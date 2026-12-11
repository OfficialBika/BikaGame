const tg = window.Telegram?.WebApp;
const initData = tg?.initData || '';
let config = null;
let sessionError = initData ? '' : 'Open the Mini App from Telegram to sign in.';
let pollTimer = null;
let rafTimer = null;
let liveRound = null;
let rocketVisual = null;
let rocketVisualReady = null;
let slotSpinTimer = null;
let wheelRotation = 0;
let minesActionBusy = false;
const urlParams = new URLSearchParams(window.location.search);
function getStartParam() {
  return String(
    tg?.initDataUnsafe?.start_param ||
    urlParams.get('tgWebAppStartParam') ||
    urlParams.get('startapp') ||
    ''
  ).trim();
}
function parseStartTarget() {
  const start = getStartParam();
  const queryGame = urlParams.get('game') || '';
  const queryRoom = urlParams.get('room') || '';
  return { game: queryGame, room: queryRoom };
}
const startTarget = parseStartTarget();

const SLOT_SYMBOLS = ['🍒', '🍋', '🍉', '🔔', '⭐', 'BAR', '7️⃣'];
const PANEL_TO_GAME = { crash: 'rocket', slot: 'slot', plinko: 'plinko', wheel: 'wheel', mines: 'mines' };
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const coin = () => config?.coin || '$';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ===== Premium v13 Audio Engine: no external files, generated with Web Audio ===== */
const AudioFX = (() => {
  const KEY_ON = 'bika_audio_enabled_v13';
  const KEY_MUSIC = 'bika_audio_music_v13';
  const KEY_SFX = 'bika_audio_sfx_v13';
  const sceneNames = { home:'Lobby Ambience', crash:'Rocket Engine', slot:'Slot Neon', plinko:'Plinko Bounce', wheel:'Lucky Wheel', mines:'Mines Tension' };
  const scales = {
    home:[196,246.94,293.66,392], crash:[110,146.83,220,293.66], slot:[261.63,329.63,392,523.25], plinko:[293.66,369.99,440,587.33], wheel:[261.63,329.63,392,493.88], mines:[82.41,110,164.81,220]
  };
  let ctx = null, master = null, musicGain = null, sfxGain = null, musicTimer = null, enabled = localStorage.getItem(KEY_ON) === '1', scene = 'home', step = 0;
  let musicVolume = Number(localStorage.getItem(KEY_MUSIC) || 32) / 100;
  let sfxVolume = Number(localStorage.getItem(KEY_SFX) || 68) / 100;
  function setup() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
    musicGain = ctx.createGain(); sfxGain = ctx.createGain();
    musicGain.gain.value = musicVolume * 0.16; sfxGain.gain.value = sfxVolume * 0.58;
    musicGain.connect(master); sfxGain.connect(master);
    return ctx;
  }
  function now() { return setup()?.currentTime || 0; }
  function safeResume() { const c = setup(); if (c && c.state === 'suspended') c.resume().catch(() => null); }
  function setGain() { if (musicGain) musicGain.gain.setTargetAtTime(musicVolume * 0.16, now(), 0.04); if (sfxGain) sfxGain.gain.setTargetAtTime(sfxVolume * 0.58, now(), 0.03); }
  function tone(freq, dur = 0.12, type = 'sine', gain = 0.18, delay = 0, dest = sfxGain) {
    const c = setup(); if (!c || !dest) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator(); const g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(Math.max(20, Number(freq) || 440), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, dur));
    osc.connect(g); g.connect(dest); osc.start(t); osc.stop(t + dur + 0.05);
  }
  function sweep(from, to, dur = 0.4, type = 'sawtooth', gain = 0.16) {
    const c = setup(); if (!c || !sfxGain) return;
    const t = c.currentTime; const osc = c.createOscillator(); const g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.035); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(sfxGain); osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise(dur = 0.24, gain = 0.12, filterFreq = 900) {
    const c = setup(); if (!c || !sfxGain) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate); const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buffer;
    const filt = c.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = filterFreq; filt.Q.value = 0.9;
    const g = c.createGain(); g.gain.value = gain;
    src.connect(filt); filt.connect(g); g.connect(sfxGain); src.start();
  }
  function arp(notes, baseDelay = 0, dur = 0.13, type = 'triangle', gain = 0.15) { notes.forEach((n, i) => tone(n, dur, type, gain, baseDelay + i * 0.075)); }
  function musicTick() {
    if (!enabled || !ctx || !musicGain || document.getElementById('bikaBackgroundMusic')?.paused === false) return;
    const notes = scales[scene] || scales.home;
    const n = notes[step % notes.length];
    tone(n, 0.7, scene === 'rocket' || scene === 'mines' ? 'sawtooth' : 'triangle', scene === 'slot' || scene === 'wheel' ? 0.045 : 0.035, 0, musicGain);
    tone(n * 1.5, 0.45, 'sine', 0.018, 0.08, musicGain);
    step += 1;
  }
  function startMusic() { if (!enabled) return; safeResume(); clearInterval(musicTimer); musicTick(); musicTimer = setInterval(musicTick, scene === 'rocket' ? 680 : scene === 'mines' ? 920 : 1180); }
  function stopMusic() { clearInterval(musicTimer); musicTimer = null; }
  function updateUI() {
    const btn = document.getElementById('soundToggleBtn');
    const dock = document.getElementById('soundDock');
    const sceneText = document.getElementById('soundSceneText');
    const mv = document.getElementById('musicVolume'); const sv = document.getElementById('sfxVolume');
    if (btn) btn.textContent = enabled ? '🔊 Sound On' : '🔇 Sound Off';
    if (dock) dock.classList.toggle('sound-on', enabled);
    if (sceneText) sceneText.textContent = enabled ? sceneNames[scene] || 'Premium Audio' : 'Tap Sound On';
    if (mv) mv.value = Math.round(musicVolume * 100);
    if (sv) sv.value = Math.round(sfxVolume * 100);
  }
  function setScene(panelId = 'home') { scene = PANEL_TO_GAME[panelId] || panelId || 'home'; updateUI(); if (enabled) startMusic(); }
  function enable() { enabled = true; localStorage.setItem(KEY_ON, '1'); setup(); safeResume(); updateUI(); startMusic(); sfx('open'); }
  function disable() { enabled = false; localStorage.setItem(KEY_ON, '0'); stopMusic(); updateUI(); }
  function toggle() { enabled ? disable() : enable(); }
  function setMusicVolume(v) { musicVolume = Math.max(0, Math.min(1, Number(v) / 100)); localStorage.setItem(KEY_MUSIC, String(Math.round(musicVolume * 100))); setGain(); updateUI(); }
  function setSfxVolume(v) { sfxVolume = Math.max(0, Math.min(1, Number(v) / 100)); localStorage.setItem(KEY_SFX, String(Math.round(sfxVolume * 100))); setGain(); updateUI(); sfx('tap'); }
  function sfx(name) {
    if (!enabled) return; safeResume();
    switch (name) {
      case 'tap': tone(520, .055, 'triangle', .11); break;
      case 'open': arp([523,659,784], 0, .09, 'triangle', .13); break;
      case 'bet': arp([330,440,660], 0, .1, 'square', .10); break;
      case 'cashout': arp([523,659,784,1046], 0, .12, 'triangle', .16); break;
      case 'rocketLaunch': noise(.38,.08,420); sweep(130,560,.48,'sawtooth',.12); break;
      case 'crash': noise(.46,.20,220); sweep(240,55,.55,'sawtooth',.16); break;
      case 'slotSpin': noise(.75,.055,1800); for (let i=0;i<9;i++) tone(700+i*24,.035,'square',.055,i*.075); break;
      case 'reelStop': tone(360,.065,'square',.12); tone(720,.045,'triangle',.08,.04); break;
      case 'win': arp([523,659,784,1046,1318],0,.13,'triangle',.18); break;
      case 'lose': tone(180,.15,'sawtooth',.10); tone(120,.18,'sine',.08,.12); break;
      case 'plinkoDrop': arp([620,560,500,450],0,.08,'triangle',.10); break;
      case 'plinkoTick': tone(640 + Math.random()*220,.035,'triangle',.08); break;
      case 'plinkoLand': tone(260,.08,'sine',.10); tone(520,.11,'triangle',.11,.08); break;
      case 'wheelSpin': sweep(260,920,.72,'triangle',.11); noise(.42,.045,2600); break;
      case 'wheelStop': arp([784,659,523],0,.09,'triangle',.12); break;
      case 'dailySpin': sweep(330,1320,.9,'triangle',.12); arp([659,784,988],.14,.09,'sine',.08); break;
      case 'cardDeal': noise(.075,.09,2200); tone(440,.05,'triangle',.13,.012); break;
      case 'cardSlide': noise(.11,.075,1700); sweep(720,420,.14,'triangle',.07); break;
      case 'turn': arp([440,587,740],0,.07,'triangle',.12); break;
      case 'tin': noise(.16,.11,700); tone(260,.11,'square',.14); tone(520,.10,'triangle',.10,.08); break;
      case 'reveal': arp([392,523,659,784],0,.08,'triangle',.14); break;
      case 'tableOpen': noise(.22,.07,450); arp([220,330,440,660],.02,.08,'triangle',.12); break;
      case 'mineGem': arp([600,760],0,.065,'triangle',.12); break;
      case 'mineBoom': noise(.44,.18,160); sweep(190,60,.42,'sawtooth',.12); break;
      case 'error': tone(130,.16,'sawtooth',.14); break;
      default: tone(440,.08,'sine',.08);
    }
  }
  function init() {
    setup(); setGain(); updateUI();
    document.getElementById('soundToggleBtn')?.addEventListener('click', toggle);
    document.getElementById('musicVolume')?.addEventListener('input', (e) => setMusicVolume(e.target.value));
    document.getElementById('sfxVolume')?.addEventListener('input', (e) => setSfxVolume(e.target.value));
    const unlock = () => { if (enabled) { safeResume(); startMusic(); } };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  }
  return { init, setScene, sfx, toggle, isEnabled: () => enabled };
})();


function setText(id, value) { const el = $(id); if (el) { const text = String((window.bikaTranslateText ? window.bikaTranslateText(value) : value) ?? ''); if (el.textContent !== text) el.textContent = text; } return el; }
function setHTML(id, value) { const el = $(id); if (el) el.innerHTML = window.bikaTranslateText ? window.bikaTranslateText(value) : value; return el; }
function setClass(id, value) { const el = $(id); if (el) el.className = value; return el; }
function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) {
    btn.dataset.busy = 'true';
    btn.dataset.oldText = btn.textContent;
    btn.textContent = label || 'Loading...';
  } else {
    delete btn.dataset.busy;
    btn.textContent = btn.dataset.oldText || btn.textContent;
    delete btn.dataset.oldText;
  }
  btn.disabled = busy;
}
function setBalance(value) {
  if (value == null || !Number.isFinite(Number(value))) return;
  const text = `${fmt(Number(value))} ${coin()}`;
  setText('balanceText', text);
  setText('stickyBalanceText', text);
}
function displayName(user = {}) { return [user.firstName || user.first_name, user.lastName || user.last_name].filter(Boolean).join(' ').trim() || user.username || 'Bika Player'; }
function setPlayer(user = {}) { const name = displayName(user); setText('playerNameText', name); setText('avatarText', name.slice(0, 2).toUpperCase()); }
function escapeHtml(v) { return String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'); }
function shortTime(ms) { const d = ms ? new Date(ms) : new Date(); return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

const endpoints = Object.freeze({
  "/api/mini/background-music": "backgroundMusic",
  "/api/mini/config": "getConfig",
  "/api/mini/crash/bet": "crashBet",
  "/api/mini/crash/cashout": "crashCashout",
  "/api/mini/crash/status": "crashStatus",
  "/api/mini/daily/free": "dailyFree",
  "/api/mini/daily/status": "dailyStatus",
  "/api/mini/history": "history",
  "/api/mini/language": "language",
  "/api/mini/me": "me",
  "/api/mini/mines/cashout": "minesCashout",
  "/api/mini/mines/open": "minesOpen",
  "/api/mini/mines/start": "minesStart",
  "/api/mini/mines/status": "minesStatus",
  "/api/mini/plinko/drop": "plinkoDrop",
  "/api/mini/slot/spin": "slotSpin",
  "/api/mini/wallet": "wallet",
  "/api/mini/wallet/lookup": "walletLookup",
  "/api/mini/wallet/stars/invoice": "miniStarsInvoice",
  "/api/mini/wallet/stars/packages": "starsPackages",
  "/api/mini/wallet/stars/status": "starsStatus",
  "/api/mini/wallet/transfer": "walletTransfer",
  "/api/mini/wallet/transfers": "walletTransfers",
  "/api/mini/weekly/claim": "weeklyClaim",
  "/api/mini/weekly/invoice": "weeklyInvoice",
  "/api/mini/weekly/status": "weeklyStatus",
  "/api/mini/wheel/daily-spin": "wheelDailySpin",
  "/api/mini/wheel/daily-status": "wheelDailyStatus",
  "/api/mini/wheel/spin": "wheelSpin"
});
async function api(path, body = {}) {
  const name = endpoints[path];
  const service = window.Telegram?.WebApp?.Serverless;
  if (!service || !name) throw new Error('Open this feature in an updated Telegram app.');
  const input = { ...body };
  if (!input.requestId) input.requestId = crypto.randomUUID();
  return new Promise((resolve,reject) => service.call(name, input, (error, result) => {
    if (error) reject(error);
    else if (result?.ok === false) reject(new Error(result.message || result.error || 'Request failed'));
    else resolve(result);
  }));
}

async function loadConfig() {
  config = await api('/api/mini/config');
  if (!config?.slot || !config?.crash || !config?.plinko || !config?.wheel || !config?.mines) {
    throw new Error('Game setup returned incomplete configuration');
  }
  setText('slotRange', `${fmt(config.slot.minBet)} - ${fmt(config.slot.maxBet)} ${coin()}`);
  [['crashBet', config.crash.minBet], ['slotBet', config.slot.minBet], ['plinkoBet', config.plinko.minBet], ['wheelBet', config.wheel.minBet], ['minesBet', config.mines.minBet]].forEach(([id, value]) => { const el = $(id); if (el) el.value = value; });
  const crashBet = $('crashBet');
  if (crashBet) { crashBet.min = config.crash.minBet; crashBet.max = config.crash.maxBet; }
  document.querySelectorAll('[data-crash-bet]').forEach(button => {
    const amount = Number(button.dataset.crashBet);
    button.disabled = amount < config.crash.minBet || amount > config.crash.maxBet;
  });
  renderPlinkoPins();
  renderPlinkoBuckets();
  renderMinesBoard(null);
}

async function loadMe() {
  const data = await api('/api/mini/me');
  if (data.user?.language) window.bikaSetLocale?.(data.user.language);
  setPlayer(data.user || {});
  setText('playerTier', data.user?.isVip ? 'VIP MEMBER' : 'PLAYER');
  setBalance(data.user?.balance);
}

function openPanel(id) {
  AudioFX.setScene(id);
  AudioFX.sfx('tap');
  document.body?.setAttribute('data-bika-game', id || 'home');
  document.documentElement?.setAttribute('data-bika-game', id || 'home');
  document.querySelectorAll('.panel').forEach((el) => el.classList.toggle('active', el.id === id));
  const navTarget = id === 'home' ? 'home' : (PANEL_TO_GAME[id] ? 'games' : null);
  if (navTarget) document.querySelectorAll('.nav-tabs .tab').forEach((el) => el.classList.toggle('active', el.dataset.b === navTarget));
  window.scrollTo({ top: 0, behavior: 'auto' });
  syncVisualLifecycle();
  const game = PANEL_TO_GAME[id];
  if (id === 'home') document.dispatchEvent(new Event('bika:home'));
  if (game && !sessionError) loadHistory(game).catch(() => null);
  if (id === 'mines' && !sessionError) refreshMinesStatus().catch(() => {});
  if (id === 'wheel' && !sessionError) loadWheelDailyStatus().catch(() => null);
}


function renderGameHistory(game, items = []) {
  const box = $(`${game}History`); if (!box) return;
  box.innerHTML = items.length ? items.map((item) => {
    const positive = Number(item.net || 0) > 0;
    const cls = positive ? 'win' : Number(item.payout || 0) > 0 ? 'paid' : 'lose';
    const label = item.label || (item.multiplier ? `x${Number(item.multiplier).toFixed(2)}` : item.outcome);
    const round = item.roundNo ? `#${item.roundNo}` : shortTime(item.createdAtMs);
    return `<div class="history-item ${cls}"><div><b>${escapeHtml(label)}</b><span>${escapeHtml(item.title || item.game)} • ${round}</span></div><strong>${Number(item.net || 0) >= 0 ? '+' : ''}${fmt(item.net)} ${coin()}</strong></div>`;
  }).join('') : '<div class="history-empty">ဒီနေ့ history မရှိသေးပါ။</div>';
}

async function loadHistory(game = 'all') {
  if (!initData) return;
  if (game === 'rocket') {
    await pollCrash();
    return;
  }
  const data = await api('/api/mini/history', { game, limit: 12 });
  renderGameHistory(game, data.items || []);
}

function refreshAllVisibleHistory() {
  const active = document.querySelector('.panel.active')?.id;
  const game = PANEL_TO_GAME[active];
  if (game) loadHistory(game).catch(() => null);
}

function renderHistory(history = []) {
  const items = Array.isArray(history) ? history.slice(0, 10) : [];
  const makeItem = (item) => {
    const m = Number(item?.multiplier || 1);
    const color = item?.color || (m < 1.5 ? 'red' : m < 2.5 ? 'yellow' : m < 5 ? 'blue' : 'green');
    return `<span class="odd ${color}" title="Round #${escapeHtml(item?.roundNo ?? '—')}">x${m.toFixed(2)}</span>`;
  };
  const html = items.length ? items.map(makeItem).join('') : '<span class="odd blue">waiting</span>';
  const row = $('oddsRow');
  if (row) row.innerHTML = html;
  const rocket = $('rocketHistory');
  if (rocket) rocket.innerHTML = items.length ? items.map((item) => makeItem(item)).join('') : '<span class="odd blue">waiting</span>';
}

// Multiplier display uses the last server-confirmed value, never a predicted payout.
function multiplierAt(round) { return Number(round?.state === 'crashed' ? (round.crashPoint ?? round.multiplier ?? 1) : (round?.multiplier ?? 1)); }
function rocketProgress(multiplier, phase) {
  if (phase === 'betting' || phase === 'connecting') return 0;
  const max = Math.max(6, Number(config?.crash?.maxMultiplier || 6));
  return Math.max(0, Math.min(1, Math.log(Math.max(1, Number(multiplier)||1)) / Math.log(max)));
}
let orbitTarget=0,orbitPosition=0,orbitRoundKey='';
function updateRocketVector(progress, phase='betting') {
  const scene=$('rocketScene'),art=$('rocketArt'),path=$('rocketTrajectoryPath'),glow=$('rocketTrajectoryGlow');
  if(!scene||!art||!path||!glow)return;
  const u=Math.max(0,Math.min(1,Number(progress)||0));
  // Path position is taken from the actual SVG path length, matching its drawn stroke.
  const length=path.getTotalLength(),p=path.getPointAtLength(length*u),q=path.getPointAtLength(Math.min(length,length*u+.4));
  const w=scene.clientWidth||320,h=scene.clientHeight||300;
  const tilt=Math.atan2((q.y-p.y)*h,(q.x-p.x)*w)*180/Math.PI;
  art.style.left=p.x+'%';art.style.top=p.y+'%';art.style.transform='translate(-50%,-50%) rotate('+ (u>=.999?-48:tilt) +'deg)';
  art.dataset.progress=String(u);
  path.style.strokeDashoffset=String(100-u*100);glow.style.strokeDashoffset=String(100-u*100);
  const impact=scene.querySelector('.orbit-impact');if(impact){impact.style.left=p.x+'%';impact.style.top=p.y+'%';}
}
function updateOrbitCountdown(round) {
  if(round?.state!=='betting')return;
  const elapsed=Math.max(0,Date.now()-round.receivedAtMs);
  const initial=Number.isFinite(round.bettingEndsAtMs)&&Number.isFinite(round.serverNowMs)?round.bettingEndsAtMs-round.serverNowMs:Number(round.secondsLeft||0)*1000;
  const remaining=Math.max(0,initial-elapsed);
  const seconds=Math.ceil(remaining/1000);
  setText('roundCountdown',seconds);
  $('rocketScene')?.style.setProperty('--count-progress',String(Math.min(1,remaining/(Math.max(1,round.betSeconds||15)*1000))));
  setText('crashState',seconds>0?'Launch in '+seconds+'s':'Awaiting server confirmation…');
  if(seconds===0&&$('crashStartBtn'))$('crashStartBtn').disabled=true;
}
function renderPlayers(round) {
  const list = $('playersList'); if (!list) return;
  const players = Array.isArray(round?.players) ? round.players : [];
  list.innerHTML = players.length ? players.map((p) => {
    const cashout = Number(p.cashoutMultiplier || 0);
    const betText = fmt(p.bet) + ' ' + coin();
    const cashText = p.cashedOut && cashout > 0 ? `x${cashout.toFixed(2)}` : '—';
    return `
      <div class="player-row ${p.me ? 'me' : ''}">
        <span><i class="player-status-dot ${p.cashedOut ? 'out' : 'live'}"></i>${escapeHtml(p.name || 'Player')}</span>
        <b class="player-bet-cell">${betText}</b>
        <em class="player-cash-cell ${p.cashedOut ? 'out' : ''}">${cashText}</em>
      </div>`;
  }).join('') : '<div class="result muted">No players yet.</div>';
}

function renderRocket(status) {
  if (Number(status.serverNowMs) < Number(liveRound?.serverNowMs)) return;
  document.dispatchEvent(new CustomEvent('bika:round', { detail: status }));
  const prevAudioKey = liveRound ? `${liveRound.id || liveRound.no || ''}:${liveRound.state || ''}` : '';
  const round = status.round || status.lastRound;
  if (!round) { setText('crashState','Waiting for next round…'); setText('phaseChip','WAITING'); if($('crashStartBtn'))$('crashStartBtn').disabled=true; if($('cashoutBtn'))$('cashoutBtn').disabled=true; if($('crashBet'))$('crashBet').disabled=true; return; }
  const key=String(round.id||round.no||'');
  if(key!==orbitRoundKey||round.state==='betting'){orbitPosition=0;orbitRoundKey=key;}
  liveRound = { ...round, serverNowMs: status.serverNowMs, receivedAtMs: Date.now() };
  orbitTarget=rocketProgress(multiplierAt(liveRound),round.state);
  setText('onlineCountText', status.onlineCount ?? '—');
  setText('rocketOnlineCount', status.onlineCount ?? '—');
  setBalance(status.balance);
  setText('roundTitle', `#${round.no || '—'}`);
  setText('phaseChip', String(round.state || 'idle').toUpperCase());
  setText('playerCount', fmt(round.playerCount || 0));
  setText('totalBet', `${fmt(round.totalBet || 0)} ${coin()}`);
  setText('totalPaid', `${fmt(round.totalPaid || 0)} ${coin()}`);
  renderPlayers(round);
  renderHistory(status.history);
  const cashBtn = $('cashoutBtn');
  if (cashBtn) cashBtn.disabled = cashBtn.dataset.busy === 'true' || !(round.state === 'running' && round.me?.canCashout);
  const betBtn = $('crashStartBtn');
  const canBet=round.state==='betting'&&!round.me?.inRound&&Number(round.secondsLeft)>0;
  if (betBtn) betBtn.disabled = betBtn.dataset.busy === 'true' || !canBet;
  if($('crashBet'))$('crashBet').disabled=!canBet;
  document.querySelectorAll('[data-crash-bet]').forEach(b=>{const amt=Number(b.dataset.crashBet);b.disabled=!canBet||amt<config?.crash?.minBet||amt>config?.crash?.maxBet;});

  const state=round.state;
  const ended=state==='crashed'||state==='no_bets';
  setText('rocketStageStatus',state==='running'?'FLIGHT IN PROGRESS':ended?'ROUND COMPLETE':state==='betting'?'BETTING PHASE':'WAITING');
  setText('rocketRunTag',state==='running'?'● IN FLIGHT':state==='crashed'?'✦ CRASHED':state==='no_bets'?'ROUND CLOSED':state==='betting'?'◉ PRE-LAUNCH':'CONNECTING');
  const nextAudioKey=key+':'+state;
  if(nextAudioKey!==prevAudioKey){if(state==='betting')AudioFX.sfx('open');if(state==='running')AudioFX.sfx('rocketLaunch');if(state==='crashed')AudioFX.sfx('crash');}
  const scene=$('rocketScene');if(scene)scene.className='rocket-scene '+(['betting','running','crashed','no_bets'].includes(state)?state:'connecting');
  const m=multiplierAt(liveRound);
  setText('crashMultiplier','x'+m.toFixed(2));
  if(state==='betting'){
    updateOrbitCountdown(liveRound);
    setText('crashResult',round.me?.inRound?'Bet confirmed · waiting for launch':'Waiting for launch');
  }else if(state==='running'){
    setText('roundCountdown','GO');
    setText('crashState',round.me?.cashedOut?'Cashout confirmed':'Flight in progress');
    if(round.me?.cashedOut)setText('crashResult','Cashout confirmed: '+fmt(round.me.payout)+' '+coin());
    else if(round.me?.inRound)setText('crashResult','Bet active');
    else setText('crashResult','No bet in this round');
  }else if(ended){
    setText('roundCountdown','—');
    setText('crashState',state==='crashed'?'Flight ended · next round soon':'Round closed · next round soon');
    if(round.me?.cashedOut)setText('crashResult','Cashout confirmed: '+fmt(round.me.payout)+' '+coin());
    else if(state==='crashed')setText('crashResult','Crashed at x'+m.toFixed(2));
    else setText('crashResult','Round closed');
  }
  if(visualPanel('crash'))updateRocketFrame(true);
}

function updateRocketFrame(immediate=false) {
  if(!liveRound)return;
  const state=liveRound.state;
  if(state==='betting'){updateOrbitCountdown(liveRound);orbitPosition=0;}
  else if(state==='crashed'||state==='no_bets'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){orbitPosition=orbitTarget;}
  else {orbitPosition+=(orbitTarget-orbitPosition)*.16;if(Math.abs(orbitTarget-orbitPosition)<.001)orbitPosition=orbitTarget;}
  updateRocketVector(orbitPosition,state);
}

let crashPollPending = false;
async function pollCrash() {
  if (crashPollPending || sessionError || !visualPanel('crash')) return;
  crashPollPending = true;
  try {
    renderRocket(await api('/api/mini/crash/status'));
    if (!sessionError) $('notTelegram')?.classList.add('hidden');
  } catch (err) {
    if($('crashStartBtn'))$('crashStartBtn').disabled=true;
    if($('cashoutBtn'))$('cashoutBtn').disabled=true;
    setText('crashState', err.message);
    if (!liveRound) {
      setText('notTelegram', sessionError || 'Game connection failed: ' + err.message);
      $('notTelegram')?.classList.remove('hidden');
    }
  } finally { crashPollPending = false; }
}

// Render only the visible game, never a hidden panel or covered account screen.
function visualPanel(id) {
  return !document.hidden && !document.getElementById('bikaNavPage')?.classList.contains('open') &&
    document.querySelector('.panel.active')?.id === id;
}
function stopRocketRaf() { if (rafTimer) cancelAnimationFrame(rafTimer); rafTimer = null; }
function startRocketRaf() {
  if (rafTimer || !visualPanel('crash') || sessionError) return;
  let last = 0;
  const tick = now => {
    if (!visualPanel('crash') || sessionError) { rafTimer = null; return; }
    if (now - last >= 32) { last = now; updateRocketFrame(); }
    rafTimer = requestAnimationFrame(tick);
  };
  rafTimer = requestAnimationFrame(tick);
}
function syncVisualLifecycle() {
  if (initData && visualPanel('crash') && !sessionError) {
    if (pollingEnabled && !pollTimer) { if($('crashStartBtn'))$('crashStartBtn').disabled=true; if($('cashoutBtn'))$('cashoutBtn').disabled=true; pollCrash(); pollTimer = setInterval(pollCrash, 850); }
    startRocketRaf();
  } else {
    stopPolling();
    stopRocketRaf();
    rocketVisual?.setActive(false);
  }
  if (initData && visualPanel('wheel') && config?.wheel && !sessionError) {
    loadWheel3D().then(instance => instance?.setActive(visualPanel('wheel') && !sessionError)).catch(() => null);
  } else wheel3D?.setActive(false);
}
let pollingEnabled = false;
function stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }
function startPolling() {
  pollingEnabled = true;
  stopPolling();
  if (document.hidden || sessionError) return;
  syncVisualLifecycle();
}
document.addEventListener('bika:page', syncVisualLifecycle);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPolling();
  else if (pollingEnabled && !sessionError) startPolling();
  syncVisualLifecycle();
});
window.addEventListener('pagehide', () => { stopPolling(); stopRocketRaf(); rocketVisual?.setActive(false); wheel3D?.setActive(false); });
window.addEventListener('pageshow', event => { if (event.persisted && pollingEnabled && !sessionError) startPolling(); });

async function placeCrashBet() { const btn = $('crashStartBtn'); setBusy(btn, true, 'Joining...'); try { renderRocket(await api('/api/mini/crash/bet', { roundId:liveRound?.id, bet: $('crashBet')?.value })); AudioFX.sfx('bet'); refreshAllVisibleHistory(); tg?.HapticFeedback?.notificationOccurred?.('success'); } catch (err) { setHTML('crashResult', `<span class="lose">${escapeHtml(err.message)}</span>`); AudioFX.sfx('error'); tg?.HapticFeedback?.notificationOccurred?.('error'); } finally { setBusy(btn, false); if (btn) btn.disabled = !(liveRound?.state === 'betting') || !!liveRound?.me?.inRound; } }
async function cashoutCrash() { const btn = $('cashoutBtn'); setBusy(btn, true, 'Cash Out...'); try { const data = await api('/api/mini/crash/cashout', { roundId:liveRound?.id }); setBalance(data.balance); renderRocket(data); setHTML('crashResult', `🎉 Cash Out: <b>${fmt(data.payout)} ${coin()}</b> at <b>x${Number(data.effectiveMultiplier || 0).toFixed(2)}</b>`); AudioFX.sfx('cashout'); refreshAllVisibleHistory(); tg?.HapticFeedback?.notificationOccurred?.('success'); } catch (err) { setHTML('crashResult', `<span class="lose">${escapeHtml(err.message)}</span>`); tg?.HapticFeedback?.notificationOccurred?.('error'); } finally { setBusy(btn, false); if (btn) btn.disabled = !(liveRound?.state === 'running' && liveRound?.me?.canCashout); } }

function setSlotReels(reels = ['?', '?', '?']) { ['slotReelA','slotReelB','slotReelC'].forEach((id, i) => setText(id, String(reels[i] || '?') === '7' ? '7️⃣' : String(reels[i] || '?'))); }
function startSlotAnimation() {
  AudioFX.sfx('slotSpin');
  const machine = $('slotMachine'); machine?.classList.remove('slot-win-glow'); machine?.classList.add('spinning');
  if (slotSpinTimer) clearInterval(slotSpinTimer);
  let ticks = 0;
  slotSpinTimer = setInterval(() => {
    ticks += 1;
    setSlotReels([0,1,2].map(() => SLOT_SYMBOLS[(Math.floor(Math.random()*SLOT_SYMBOLS.length) + ticks) % SLOT_SYMBOLS.length]));
  }, 70);
}
async function stopSlotAnimation(reels) {
  if (slotSpinTimer) clearInterval(slotSpinTimer);
  slotSpinTimer = null;
  const ids = ['slotReelA','slotReelB','slotReelC'];
  for (let i = 0; i < ids.length; i += 1) {
    await sleep(430);
    setText(ids[i], String(reels[i] || '?') === '7' ? '7️⃣' : String(reels[i] || '?'));
    $(ids[i])?.classList.add('reel-stop');
    setTimeout(() => $(ids[i])?.classList.remove('reel-stop'), 420);
    tg?.HapticFeedback?.impactOccurred?.('light');
    AudioFX.sfx('reelStop');
  }
  $('slotMachine')?.classList.remove('spinning');
}
async function spinSlot() { const btn = $('spinBtn'); setBusy(btn, true, 'SPINNING...'); setClass('slotResult', 'result muted'); setText('slotResult', '🎰 Reels rolling...'); startSlotAnimation(); try { const data = await api('/api/mini/slot/spin', { bet: $('slotBet')?.value }); await sleep(2800); await stopSlotAnimation(data.reels || ['?','?','?']); setBalance(data.balance); const won = Number(data.payout || 0) > 0; $('slotMachine')?.classList.toggle('slot-win-glow', won); setClass('slotResult', `result ${won ? 'win' : 'lose'}`); setHTML('slotResult', `${won ? '🏆 BIG WIN' : '💨 TRY AGAIN'}<br>Bet: <b>${fmt(data.bet)} ${coin()}</b> • Payout: <b>${fmt(data.payout)} ${coin()}</b> • Net: <b>${fmt(data.net)} ${coin()}</b>`); AudioFX.sfx(won ? 'win' : 'lose'); refreshAllVisibleHistory(); } catch (err) { await stopSlotAnimation(['?','?','?']); setClass('slotResult','result lose'); setText('slotResult', err.message); AudioFX.sfx('error'); } finally { setBusy(btn, false); } }

function renderPlinkoPins() {
  const board = $('plinkoBoard'); if (!board) return;
  board.querySelectorAll('.plinko-pin').forEach((pin) => pin.remove());
  const rows = 14;
  for (let r = 0; r < rows; r += 1) {
    const count = 4 + r;
    const top = 8 + r * 6.05;
    for (let c = 0; c < count; c += 1) {
      const pin = document.createElement('i');
      pin.className = 'plinko-pin';
      const span = Math.min(82, 34 + r * 4.3);
      const left = 50 + (c - (count - 1) / 2) * (span / Math.max(1, count - 1));
      pin.style.left = `${left}%`;
      pin.style.top = `${top}%`;
      board.appendChild(pin);
    }
  }
  const ball = $('plinkoBall');
  if (ball && !ball.dataset.dropped) {
    ball.style.left = '50%';
    ball.style.top = '5%';
    ball.style.opacity = '0.92';
    ball.style.transform = 'translate(-50%, -50%) scale(1)';
  }
}
function renderPlinkoBuckets(hitIndex = null) { const row = $('plinkoBuckets'); if (!row || !config?.plinko?.buckets) return; row.innerHTML = config.plinko.buckets.map((b) => `<div class="bucket ${hitIndex === b.index ? 'hit' : ''}">${b.label}</div>`).join(''); }
async function animatePlinkoPath(data) {
  AudioFX.sfx('plinkoDrop');
  const ball = $('plinkoBall'); if (!ball) return;
  const path = Array.isArray(data.path) ? data.path : [];
  const board = $('plinkoBoard');
  if (board) board.classList.add('dropping');
  ball.dataset.dropped = '1';
  ball.classList.remove('settled');
  ball.style.opacity = '1';
  ball.style.left = '50%';
  ball.style.top = '5%';
  ball.style.transform = 'translate(-50%, -50%) scale(1)';
  await sleep(180);
  let x = 50;
  const rows = 14;
  for (let i = 0; i < rows; i += 1) {
    const dir = path[i] || (Math.random() > 0.5 ? 'R' : 'L');
    const wobble = i % 3 === 0 ? 1.1 : i % 3 === 1 ? -0.7 : 0.35;
    x += dir === 'R' ? 3.55 : -3.55;
    x += wobble;
    x = Math.max(8, Math.min(92, x));
    const y = 10 + i * 5.95;
    ball.style.left = `${x}%`;
    ball.style.top = `${y}%`;
    ball.style.transform = `translate(-50%, -50%) scale(${i % 2 ? 0.92 : 1.1}) rotate(${dir === 'R' ? 16 : -16}deg)`;
    tg?.HapticFeedback?.impactOccurred?.('soft');
    AudioFX.sfx('plinkoTick');
    await sleep(255);
  }
  const finalX = 5 + Number(data.bucket?.index || 0) * 10;
  ball.style.left = `${finalX}%`;
  ball.style.top = '92%';
  ball.style.transform = 'translate(-50%, -50%) scale(1.18)';
  ball.classList.add('settled');
  AudioFX.sfx('plinkoLand');
  if (board) board.classList.remove('dropping');
  await sleep(250);
}
let plinkoActionBusy = false;
async function dropPlinko() { if (plinkoActionBusy) return; plinkoActionBusy = true; const btn = $('plinkoBtn'); setBusy(btn, true, 'DROPPING...'); setClass('plinkoResult','result muted'); setText('plinkoResult','🟡 Ball တစ်ချက်ချင်းလှိမ့်ကျနေပါတယ်...'); renderPlinkoBuckets(); try { const data = await api('/api/mini/plinko/drop', { bet: $('plinkoBet')?.value }); await animatePlinkoPath(data); renderPlinkoBuckets(data.bucket.index); setBalance(data.balance); const won = Number(data.payout || 0) > Number(data.bet || 0); setClass('plinkoResult', `result ${won ? 'win' : Number(data.payout) > 0 ? '' : 'lose'}`); setHTML('plinkoResult', `Bucket: <b>${escapeHtml(data.bucket.label)}</b> • Payout: <b>${fmt(data.payout)} ${coin()}</b> • Net: <b>${fmt(data.net)} ${coin()}</b>`); AudioFX.sfx(won ? 'win' : Number(data.payout) > 0 ? 'cashout' : 'lose'); refreshAllVisibleHistory(); } catch (err) { setClass('plinkoResult','result lose'); setText('plinkoResult', err.message); AudioFX.sfx('error'); } finally { plinkoActionBusy = false; setBusy(btn, false); } }


function renderMinesBoard(game) { const board = $('minesBoard'); if (!board) return; const tiles = game?.tiles || Array.from({length:25}, (_, i) => ({ index:i, label:'hidden' })); board.innerHTML = tiles.map((t) => { const cls = t.exploded ? 'boom' : t.label === 'mine' ? 'mine' : t.opened ? 'safe' : ''; const icon = t.exploded ? '💥' : t.label === 'mine' ? '💣' : t.opened ? '💎' : '?'; return `<button class="mine-tile ${cls}" data-mine-index="${t.index}" ${game?.state !== 'playing' || t.opened ? 'disabled' : ''}>${icon}</button>`; }).join(''); }

let minesGame = null;
let minesExpiryTimer;
async function refreshMinesStatus() {
  const previous = minesGame;
  const status = await api('/api/mini/mines/status');
  if (minesGame !== previous) return;
  renderMines(status.game, status.balance);
  if (previous?.state === 'playing' && !status.game) setText('minesResult', 'Round ended. You can start a new game.');
}
function updateMinesButtons() {
  const playing = minesGame?.state === 'playing';
  const start = $('minesStartBtn');
  const cash = $('minesCashoutBtn');
  if (start) start.disabled = start.dataset.busy === 'true' || playing;
  if (cash) cash.disabled = cash.dataset.busy === 'true' || !playing || minesGame.cashoutLocked;
}
function renderMines(game, balance) {
  minesGame = game;
  clearTimeout(minesExpiryTimer);
  if (game?.state === 'playing' && game.expiresAtMs) {
    const delay = Math.max(1500, game.expiresAtMs - Date.now() + 200);
    minesExpiryTimer = setTimeout(() => refreshMinesStatus().catch(() => {}), delay);
  }
  if (balance != null) setBalance(balance); renderMinesBoard(game); setText('minesSafe', game ? `${game.safeOpened}/${25 - game.mineCount}` : '0'); setText('minesMulti', `x${Number(game?.multiplier || 1).toFixed(2)}`); setText('minesCash', game?.cashoutLocked ? 'Locked' : `${fmt(game?.cashoutEstimate || 0)} ${coin()}`); updateMinesButtons(); }
async function startMines() { if (minesActionBusy) return; minesActionBusy = true; const btn = $('minesStartBtn'); setBusy(btn, true, 'STARTING...'); try { const data = await api('/api/mini/mines/start', { bet: $('minesBet')?.value }); renderMines(data.game, data.balance); AudioFX.sfx('bet'); setClass('minesResult','result muted'); setText('minesResult', `Safe ${data.game.minCashoutSafe} ခုဖွင့်ပြီးမှ Cash Out လုပ်နိုင်ပါတယ်။`); } catch (err) { setClass('minesResult','result lose'); setText('minesResult', err.message); } finally { minesActionBusy = false; setBusy(btn, false); updateMinesButtons(); } }
async function openMine(index) { if (minesActionBusy) return; minesActionBusy = true; try { const data = await api('/api/mini/mines/open', { index }); renderMines(data.game, data.balance); if (data.result === 'lost') { setClass('minesResult','result lose'); setText('minesResult', '💥 BOOM! Mine ထိသွားပါပြီ။'); AudioFX.sfx('mineBoom'); refreshAllVisibleHistory(); } else { setClass('minesResult','result win'); setText('minesResult', '💎 Safe! ဆက်ဖွင့်မလား Cash Out လုပ်မလား ရွေးပါ။'); AudioFX.sfx('mineGem'); } } catch (err) { setClass('minesResult','result lose'); setText('minesResult', err.message); if (err.payload?.error === 'NO_ACTIVE_MINES') refreshMinesStatus().catch(() => {}); } finally { minesActionBusy = false; } }
async function cashoutMines() { if (minesActionBusy) return; minesActionBusy = true; const btn = $('minesCashoutBtn'); setBusy(btn, true, 'CASHING...'); try { const data = await api('/api/mini/mines/cashout'); renderMines(data.game, data.balance); setClass('minesResult','result win'); setHTML('minesResult', `✅ Cash Out Success: <b>${fmt(data.payout)} ${coin()}</b>`); AudioFX.sfx('cashout'); refreshAllVisibleHistory(); } catch (err) { setClass('minesResult','result lose'); setText('minesResult', err.message); } finally { minesActionBusy = false; setBusy(btn, false); updateMinesButtons(); } }

function normalizeDeg(value) { return ((Number(value || 0) % 360) + 360) % 360; }
function wheelSegmentStopAngle(segmentIndex, jitter = 0) {
  const degrees = Number(config?.wheel?.segmentDegrees || 36);
  const center = Number(segmentIndex || 0) * degrees + degrees / 2;
  return normalizeDeg(360 - center + Number(jitter || 0));
}
function spinWheelTo(segmentIndex, stopAngleDegrees, mode = 'paid') {
  AudioFX.sfx(mode === 'daily' ? 'dailySpin' : 'wheelSpin');
  const target = Number.isFinite(Number(stopAngleDegrees)) ? normalizeDeg(stopAngleDegrees) : wheelSegmentStopAngle(segmentIndex);
  const current = normalizeDeg(wheelRotation);
  const delta = normalizeDeg(target - current);
  const extraTurns = mode === 'daily' ? 7 : 6;
  wheelRotation += extraTurns * 360 + delta;
  const duration = mode === 'daily' ? 5850 : 5250;
  const disk = $('wheelDisk');
  if (disk) { disk.dataset.activeIndex = String(segmentIndex ?? ''); disk.style.setProperty('--spin-duration', duration + 'ms'); }
  const animate = (instance) => {
    if (instance?.spinTo) {
      instance.spinTo(wheelRotation, duration);
      setTimeout(() => AudioFX.sfx('wheelStop'), Math.max(0, duration - 10));
      return;
    }
    if (disk) {
      disk.classList.add('wheel-spinning');
      disk.style.transform = `rotate(${wheelRotation}deg)`;
      setTimeout(() => { disk.classList.remove('wheel-spinning'); AudioFX.sfx('wheelStop'); }, duration);
    }
  };
  if (wheel3D) animate(wheel3D);
  else loadWheel3D().then(animate).catch(() => null);
}
function renderWheelTarget(segment) {
  const label = segment?.label || '—';
  setHTML('wheelTarget', `Pointer result: <b>${escapeHtml(label)}</b>`);
}
async function loadWheelDailyStatus() {
  if (!initData) return;
  try {
    const data = await api('/api/mini/wheel/daily-status');
    const btn = $('dailyWheelBtn');
    const info = $('dailyWheelInfo');
    if (btn) { btn.dataset.available = data.available ? '1' : '0'; if (btn.dataset.busy !== 'true') { btn.disabled = !data.available; btn.textContent = data.available ? 'FREE DAILY SPIN' : 'CLAIMED TODAY'; } }
    if (info) {
      if (data.available) info.innerHTML = `1 free spin today • base reward <b>${fmt(data.baseReward)} ${coin()}</b>`;
      else info.innerHTML = `Claimed today: <b>${escapeHtml(data.last?.label || '—')}</b> • next reset tomorrow`;
    }
    const reward = $('dailyWheelReward');
    if (reward) reward.textContent = data.baseReward != null ? `${fmt(data.baseReward)} ${coin()}` : '—';
  } catch (_) {}
}

let wheel3D = null;
let wheel3DReady = null;

function wheelFallbackBuild(segments) {
  const disk = $('wheelDisk');
  const legend = $('wheelLegend');
  if (!disk) return;
  const list = Array.isArray(segments) ? segments : [];
  const palette = ['#ff3f73','#ff5d3b','#ffd158','#58e64f','#15cfc7','#229be8','#5363ff','#9347ff','#d83bc6','#f24970'];
  const colors = list.map((s, i) => /^#[0-9a-f]{3,8}$/i.test(String(s.color || '')) ? s.color : palette[i % palette.length]);
  const count = Math.max(1, colors.length);
  const step = 360 / count;
  disk.classList.remove('wheel-3d-host');
  disk.classList.add('wheel-2d-fallback');
  disk.style.setProperty('--fallback-count', String(count));
  disk.style.setProperty('background', `conic-gradient(from 0deg,${colors.map((color, i) => `${color} ${i * step}deg ${(i + 1) * step}deg`).join(',')})`, 'important');
  disk.innerHTML = list.map((segment, i) => {
    const angle = i * step + step / 2;
    return `<span class="wheel-mark" style="--a:${angle}deg"><i>${escapeHtml(segment.label || '')}</i></span>`;
  }).join('');
  if (legend) legend.innerHTML = list.map((segment, i) => `<span class="legend-${i}" style="--c:${escapeHtml(colors[i])}">${escapeHtml(segment.label || '')}</span>`).join('');
}

async function loadWheel3D() {
  if (wheel3D) return wheel3D;
  if (wheel3DReady) return wheel3DReady;
  // Telegram Android WebViews vary widely in WebGL support. Use the fully
  // rendered CSS wheel on phones so a failed/black WebGL canvas can never
  // replace the usable wheel with an empty disk.
  if (window.matchMedia?.('(max-width: 1199px), (prefers-reduced-motion: reduce)').matches || window.innerWidth < 1200) {
    wheelFallbackBuild(config?.wheel?.segments || []);
    wheel3DReady = Promise.resolve(null);
    return wheel3DReady;
  }
  wheel3DReady = import('/wheel-three-v1.js?v=20261206-ui1')
    .then((mod) => mod.createBikaWheel3D($('wheelDisk'), config?.wheel?.segments || []))
    .then((instance) => {
      if (!instance) throw new Error('Three.js wheel did not initialize');
      wheel3D = instance;
      $('wheelDisk')?.classList.remove('wheel-2d-fallback');
      $('wheelDisk')?.style.removeProperty('background');
      wheel3D.refresh(config?.wheel?.segments || []);
      wheel3D.setActive(visualPanel('wheel'));
      return wheel3D;
    })
    .catch((err) => {
      wheel3DReady = null;
      console.warn('BIKA Three.js wheel unavailable; using CSS wheel.', err);
      wheelFallbackBuild(config?.wheel?.segments || []);
      return null;
    });
  return wheel3DReady;
}

function buildWheel() {
  const segments = config?.wheel?.segments || [];
  const legend = $('wheelLegend');
  if (legend) legend.innerHTML = segments.map((s, i) => `<span class="legend-${i}" style="--c:${escapeHtml(s.color || '#7e88ff')}">${escapeHtml(s.label || '')}</span>`).join('');
  wheelFallbackBuild(segments);
  if (visualPanel('wheel')) syncVisualLifecycle();
}

let wheelActionBusy = false;
async function spinWheel() {
  if (wheelActionBusy) return;
  wheelActionBusy = true;
  const btn = $('wheelBtn');
  const centerBtn = $('wheelCenterBtn');
  setBusy(btn, true, 'SPINNING...');
  if (centerBtn) { centerBtn.disabled = true; centerBtn.classList.add('is-busy'); centerBtn.setAttribute('aria-busy', 'true'); }
  setClass('wheelResult','result muted');
  setText('wheelResult','🎡 Wheel လည်နေပါတယ်... မြှားအောက်မှာရပ်တဲ့ result နဲ့ payout တိတိကျကျတူပါမယ်');
  renderWheelTarget(null);
  try {
    const data = await api('/api/mini/wheel/spin', { bet: $('wheelBet')?.value });
    spinWheelTo(data.segment?.index, data.stopAngleDegrees, 'paid');
    await sleep(5350);
    setBalance(data.balance);
    renderWheelTarget(data.segment);
    const won = Number(data.payout || 0) > Number(data.bet || 0);
    setClass('wheelResult', `result ${won ? 'win' : Number(data.payout) > 0 ? '' : 'lose'}`);
    setHTML('wheelResult', `Result: <b>${escapeHtml(data.segment?.label || '?')}</b> • Payout: <b>${fmt(data.payout)} ${coin()}</b> • Net: <b>${fmt(data.net)} ${coin()}</b>`);
    refreshAllVisibleHistory();
    loadWheelDailyStatus().catch(() => null);
    AudioFX.sfx(won ? 'win' : Number(data.payout) > 0 ? 'cashout' : 'lose');
    tg?.HapticFeedback?.notificationOccurred?.(won ? 'success' : 'warning');
  } catch (err) {
    AudioFX.sfx('error');
    setClass('wheelResult','result lose');
    setText('wheelResult', err.message);
    tg?.HapticFeedback?.notificationOccurred?.('error');
  } finally {
    wheelActionBusy = false;
    setBusy(btn, false);
    if (centerBtn) { centerBtn.disabled = false; centerBtn.classList.remove('is-busy'); centerBtn.removeAttribute('aria-busy'); }
  }
}

async function spinDailyWheel() {
  if (wheelActionBusy) return;
  wheelActionBusy = true;
  const btn = $('dailyWheelBtn');
  setBusy(btn, true, 'CLAIMING...');
  let claimed = false;
  setClass('wheelResult','result muted');
  setText('wheelResult','🎁 Daily Free Spin လည်နေပါတယ်...');
  renderWheelTarget(null);
  try {
    const data = await api('/api/mini/wheel/daily-spin');
    claimed = true;
    spinWheelTo(data.segment?.index, data.stopAngleDegrees, 'daily');
    await sleep(5950);
    setBalance(data.balance);
    renderWheelTarget(data.segment);
    const won = Number(data.payout || 0) > 0;
    setClass('wheelResult', `result ${won ? 'win' : 'lose'}`);
    setHTML('wheelResult', `🎁 Daily Result: <b>${escapeHtml(data.segment?.label || '?')}</b> • Bonus: <b>${fmt(data.payout)} ${coin()}</b>`);
    refreshAllVisibleHistory();
    AudioFX.sfx(won ? 'win' : 'lose');
    tg?.HapticFeedback?.notificationOccurred?.(won ? 'success' : 'warning');
  } catch (err) {
    AudioFX.sfx('error');
    setClass('wheelResult','result lose');
    setText('wheelResult', err.message);
    tg?.HapticFeedback?.notificationOccurred?.('error');
  } finally {
    setBusy(btn, false);
    wheelActionBusy = false;
    if (btn && claimed) { btn.dataset.available = '0'; btn.disabled = true; btn.textContent = 'CLAIMED TODAY'; }
    await loadWheelDailyStatus();
  }
}


function bindEvents() {
  document.querySelectorAll('[data-open]').forEach((btn) => btn.addEventListener('click', () => openPanel(btn.dataset.open)));
  document.querySelectorAll('[data-refresh-history]').forEach((btn) => btn.addEventListener('click', () => loadHistory(btn.dataset.refreshHistory).catch(() => null)));
  $('rocketRefresh')?.addEventListener('click',pollCrash);
  $('crashStartBtn')?.addEventListener('click', placeCrashBet); $('cashoutBtn')?.addEventListener('click', cashoutCrash);
  $('spinBtn')?.addEventListener('click', spinSlot); $('plinkoBtn')?.addEventListener('click', dropPlinko); $('wheelBtn')?.addEventListener('click', spinWheel); $('wheelCenterBtn')?.addEventListener('click', spinWheel); $('dailyWheelBtn')?.addEventListener('click', spinDailyWheel); $('minesStartBtn')?.addEventListener('click', startMines); $('minesCashoutBtn')?.addEventListener('click', cashoutMines);
  document.querySelectorAll('[data-crash-bet]').forEach((b) => b.addEventListener('click', () => $('crashBet').value = b.dataset.crashBet));
  document.querySelectorAll('[data-slot-bet]').forEach((b) => b.addEventListener('click', () => $('slotBet').value = b.dataset.slotBet));
  document.querySelectorAll('[data-plinko-bet]').forEach((b) => b.addEventListener('click', () => $('plinkoBet').value = b.dataset.plinkoBet));
  document.querySelectorAll('[data-wheel-bet]').forEach((b) => b.addEventListener('click', () => $('wheelBet').value = b.dataset.wheelBet));
  document.querySelectorAll('[data-mines-bet]').forEach((b) => b.addEventListener('click', () => $('minesBet').value = b.dataset.minesBet));
  $('minesBoard')?.addEventListener('click', (e) => { const btn = e.target.closest('[data-mine-index]'); if (btn && !btn.disabled) openMine(Number(btn.dataset.mineIndex)); });
}

// Expose the panel controller for the Mini App's overlay navigation.
window.openPanel = openPanel;

async function init() {
  tg?.ready?.(); tg?.expand?.();
  try { tg?.setHeaderColor?.('#080a17'); tg?.setBackgroundColor?.('#080a17'); } catch (_) {}
  if (!initData) $('notTelegram')?.classList.remove('hidden');
  AudioFX.init();
  bindEvents();
  await loadConfig();
  buildWheel();
  if (!initData) return;
  try {
    await loadMe();
  } catch (err) {
    setText('balanceText', 'Unavailable');
    setText('stickyBalanceText', 'Unavailable');
    console.warn('BIKA Mini App balance request failed', err);
  }
  if (sessionError) return;
  try { await loadWheelDailyStatus(); } catch (_) {}
  try { await refreshMinesStatus(); } catch (_) {}
  if (sessionError) return;
  startPolling();
  if (PANEL_TO_GAME[startTarget.game]) openPanel(startTarget.game);
}


const appReady = init().catch((err) => { setHTML('notTelegram', escapeHtml(err.message || err)); $('notTelegram')?.classList.remove('hidden'); });
