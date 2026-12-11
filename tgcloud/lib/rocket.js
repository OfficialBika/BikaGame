import { db, EndpointError } from 'sdk';
import { getSetting, getTransaction, userById } from './economy.js';

const bettingMs = 8000;
const pauseMs = 1200;
const databaseClock = "CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)";
const keyFor = (type, round, user) => 'rocket:' + type + ':' + round + ':' + user;

async function currentRound() {
  const previous = await db.get('SELECT * FROM rocket_rounds ORDER BY id DESC LIMIT 1');
  const opens = Date.now();
  if (previous && opens < previous.impact + pauseMs) return previous;
  const id = (previous?.id || 0) + 1;
  const rtp = Number(await getSetting('web_game_rtp_rocket', 76));
  const roll = Math.random();
  const target = roll < 0.08 ? 1.05 + Math.random() * 0.3 :
    Math.max(1.05, Math.min(30, rtp / 100 * (0.68 + Math.random() * 0.18) / Math.max(0.0001,1 - roll)));
  const point = Math.floor(target * 100) / 100;
  const duration = point <= 1.25 ? 3000 + (point - 1.05) * 4200 :
    point <= 2 ? 4200 + (point - 1.25) * 4200 :
    point <= 4 ? 7350 + (point - 2) * 3600 : Math.min(26000,14550 + (point - 4) * 2500);
  const launch = opens + bettingMs;
  await db.run('INSERT OR IGNORE INTO rocket_rounds(id,opens,launch,impact,point) VALUES(:id,:opens,:launch,:impact,:point)',
    {':id':id, ':opens':opens, ':launch':launch, ':impact':launch + Math.round(duration), ':point':point});
  return db.get('SELECT * FROM rocket_rounds WHERE id=:id',{':id':id});
}

function multiplier(round, time) {
  const elapsed = Math.max(0, Math.min(1, (time - round.launch) / (round.impact - round.launch)));
  return Math.floor((1 + (round.point - 1) * Math.pow(elapsed,1.12)) * 100) / 100;
}

async function playersFor(round, id) {
  return db.all(`SELECT b.account_user_id AS userId, u.first_name AS name, b.amount AS bet,
    COALESCE(c.amount,0) AS payout, COALESCE(c.multiplier,0) AS cashoutMultiplier
    FROM transactions b JOIN users u ON u.tg_id=b.account_user_id
    LEFT JOIN transactions c ON c.idempotency_key='rocket:cashout:' || :id || ':' || b.account_user_id
    WHERE b.idempotency_key GLOB :pattern ORDER BY b.amount DESC`,
    {':id': round.id, ':pattern':'rocket:bet:' + round.id + ':*'});
}

export async function rocketAction(action, body, userId) {
  const round = await currentRound();
  const time = Date.now();
  const factor = multiplier(round,time);
  const state = time < round.launch ? 'betting' : time < round.impact ? 'running' : 'crashed';
  let receipt;
  if (action !== 'crashStatus') {
    if (Number(body.roundId) !== round.id) throw new EndpointError('This round has ended.');
    const betKey = keyFor('bet',round.id,userId);
    const isBet = action !== 'crashCashout';
    const key = isBet ? betKey : keyFor('cashout',round.id,userId);
    receipt = await getTransaction(key);
    if (!receipt) {
      const stake = isBet ? Number(body.bet) : Number((await getTransaction(betKey))?.amount);
      if (!Number.isSafeInteger(stake) || stake < 50 || stake > 10000) throw new EndpointError('A bet of 50–10,000 Bal is required.');
      if (isBet ? state !== 'betting' : state !== 'running' || factor < 1.10) throw new EndpointError('The action is unavailable at this point in the round.');
      const amount = isBet ? stake : Math.floor(stake * factor);
      const window = isBet ? databaseClock + ' < launch AND (SELECT count(*) FROM transactions WHERE idempotency_key GLOB :pattern) < 150' :
        databaseClock + ' >= launch AND ' + databaseClock + ' < impact';
      const args = {':id':round.id, ':key':key, ':user':userId, ':type':isBet?'rocket_bet':'rocket_cashout', ':amount':amount,
        ':delta':isBet?-amount:amount, ':stake':isBet?amount:0, ':paid':isBet?0:amount, ':factor':isBet?0:factor};
      if (isBet) args[':pattern'] = 'rocket:bet:' + round.id + ':*';
      // Check the deadline at the same database write that debits or pays the player.
      await db.run(`INSERT OR IGNORE INTO transactions
        (type,idempotency_key,account_user_id,amount,balance_delta,required_balance,treasury_delta,required_treasury,
         total_lost_delta,total_won_delta,bet_amount,payout_amount,multiplier,history_user_id,game_key,created_at)
        SELECT :type,:key,:user,:amount,:delta,:stake,-:delta,:paid,:stake,:paid,:stake,:paid,:factor,:user,'crash',unixepoch()
        FROM rocket_rounds WHERE id=:id AND ` + window, args);
      receipt = await getTransaction(key);
      if (!receipt) throw new EndpointError('The round closed or is full.');
    }
  }
  const rows = await playersFor(round,userId);
  const mine = rows.find(row => row.userId === userId);
  const history = await db.all('SELECT id AS no, point AS crashPoint FROM rocket_rounds WHERE impact <= :now ORDER BY id DESC LIMIT 12',{':now':time});
  return { ok:true, serverNowMs:time, balance:(await userById(userId)).balance, history,
    ...(action === 'crashCashout' ? {payout:receipt.amount,effectiveMultiplier:receipt.multiplier} : {}),
    round:{ id:round.id, no:round.id, state, multiplier:factor, crashPoint:state==='crashed'?round.point:null,
      bettingEndsAtMs:round.launch, betSeconds:bettingMs/1000, startedAtMs:round.launch,
      secondsLeft:Math.max(0,Math.ceil((round.launch-time)/1000)), playerCount:rows.length,
      players:rows.slice(0,15).map(row => ({ name:row.name,bet:row.bet,payout:row.payout,cashoutMultiplier:row.cashoutMultiplier,me:row.userId===userId,cashedOut:row.payout>0 })),
      totalBet:rows.reduce((n,row)=>n+row.bet,0), totalPaid:rows.reduce((n,row)=>n+row.payout,0),
      me:{ inRound:!!mine, bet:mine?.bet||0, cashedOut:!!mine?.payout, canCashout:!!mine&&!mine.payout&&state==='running'&&factor>=1.1 } } };
}
