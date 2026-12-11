import { api, db, EndpointError } from 'sdk';
import { and, eq, asc } from 'sdk/db';
import { users, paymentEvents, weeklyReceipts } from '../schema.js';
import { claimDailyReward, hasIdempotencyKey, settleAward, userById } from './economy.js';
import { yangonDayBounds } from './dailyPolicy.js';
import { STAR_PACKAGES, STAR_TO_BAL, packageBalance } from './stars.js';

const dayMs = 86400000;
const offset = 390 * 60000;
const passPrice = 30;
const dayNumber = ms => Math.floor((ms + offset) / dayMs);
const claimKey = (id, day) => 'weekly-claim:' + id + ':' + day;

export async function recordPass(id, receipt, seconds) {
  if (!Number.isSafeInteger(seconds) || seconds <= 0) throw new EndpointError('Invalid receipt date.');
  await db.insert(weeklyReceipts).values({ id: receipt, userId: id, day: dayNumber(seconds * 1000) }).onConflictDoNothing().run();
}

export async function weeklyPayment(message) {
  const payment = message.successful_payment;
  const payload = payment.invoice_payload;
  if (!String(payload).startsWith('weekly:')) return false;
  if (!isWeeklyInvoice(payload, message.from.id) || payment.currency !== 'XTR' || payment.total_amount !== passPrice || !payment.telegram_payment_charge_id)
    throw new EndpointError('Invalid Weekly Bal Pass payment.');
  await recordPass(message.from.id, 'stars:' + payment.telegram_payment_charge_id, message.date);
  return true;
}

export function isWeeklyInvoice(payload, id) {
  return typeof payload === 'string' && /^weekly:\d+:[a-f0-9-]{36}$/i.test(payload) && payload.split(':')[1] === String(id);
}

async function passStatus(id, today) {
  const receipts = await db.select().from(weeklyReceipts).where(eq(weeklyReceipts.userId, id)).orderBy(asc(weeklyReceipts.day)).all();
  let start = 0, end = 0;
  for (const row of receipts) {
    if (end <= row.day) start = row.day;
    end = Math.max(row.day, end) + 7;
  }
  const active = today >= start && today < end;
  const day = active ? (today - start) % 7 + 1 : 0;
  const week = [];
  for (let i = 1; i <= 7; i++) {
    if (!active || i > day) week.push('upcoming');
    else if (await hasIdempotencyKey(claimKey(id, today + i - day))) week.push('claimed');
    else week.push(i === day ? 'today' : 'missed');
  }
  return { ok:true, enabled:true, active, day, week, daysLeft:active ? end - today : 0, claimed:active && week[day-1] === 'claimed', nextReset:(today+1)*dayMs-offset };
}

export async function accountAction(action, input, id) {
  const today = dayNumber(Date.now());
  switch (action) {
    case 'weeklyStatus': return passStatus(id, today);
    case 'weeklyClaim': {
      const pass = await passStatus(id, today);
      if (!pass.active) throw new EndpointError('An active Weekly Bal Pass is required.');
      const result = await settleAward({ userId:id, amount:600000, type:'weekly_pass_claim', idempotencyKey:claimKey(id,today) });
      return { ok:true, credited:!result.duplicate, balance:result.balance };
    }
    case 'dailyStatus': {
      const user = await userById(id);
      const key = 'daily-claim:' + id + ':' + yangonDayBounds().dayKey;
      return { ok:true, freeAvailable:!(await hasIdempotencyKey(key)), balance:user.balance };
    }
    case 'dailyFree': {
      const result = await claimDailyReward(id);
      return { ...result, amount:result.reward };
    }
    case 'language': {
      if (!['my','en','cn','jp','kr','fr','ru','hi','ar'].includes(input.language)) throw new EndpointError('Unsupported language.');
      await db.update(users).set({ languageCode:input.language }).where(eq(users.tgId,id)).run();
      return { ok:true, language:input.language };
    }
    case 'starsPackages': return { ok:true, enabled:true, rate:STAR_TO_BAL, packages:STAR_PACKAGES.map(stars => ({stars,balance:packageBalance(stars)})) };
    case 'starsStatus': {
      const row = await db.select().from(paymentEvents).where(and(eq(paymentEvents.userId,id),eq(paymentEvents.invoicePayload,String(input.payload)))).get();
      return { ok:true, credited:row?.status === 'completed', balance:(await userById(id)).balance };
    }
    case 'weeklyInvoice':
    case 'miniStarsInvoice': {
      const weekly = action === 'weeklyInvoice';
      const stars = weekly ? passPrice : Number(input.stars);
      if (!weekly && !STAR_PACKAGES.includes(stars)) throw new EndpointError('Invalid Stars package.');
      const nonce = String(input.requestId || '');
      if (!/^[a-f0-9-]{36}$/i.test(nonce)) throw new EndpointError('Invalid invoice request.');
      const payload = weekly ? 'weekly:' + id + ':' + nonce : JSON.stringify({v:1,kind:'bal_purchase',userId:String(id),stars,nonce});
      const title = weekly ? 'BIKA Weekly Bal Pass' : 'BIKA Balance';
      const description = weekly ? 'Claim 600,000 Bal each Myanmar calendar day for 7 days.' : packageBalance(stars).toLocaleString() + ' Bal';
      const url = await api.createInvoiceLink({title,description,payload,currency:'XTR',provider_token:'',prices:[{label:title,amount:stars}]});
      return { ok:true, url, payload };
    }
    default: throw new EndpointError('Unknown account action.');
  }
}
