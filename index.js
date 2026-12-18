require('dotenv').config();

const path = require('path');
const express = require('express');
const compression = require('compression');
const { createMiniAppHttpPolicy } = require('./src/web/miniAppHttpPolicy');
const { bot, initBotInfo, getBotInfo } = require('./src/config/bot');
const { connectMongo, closeMongo, isHistoryReady, isHistoryConfigured, isDbOneWriteBlocked, startTransactionHistoryOutbox, stopTransactionHistoryOutbox } = require('./src/config/database');
const { env, USE_WEBHOOK } = require('./src/config/env');
const { ensureTreasury } = require('./src/services/treasuryService');
const gameHistoryRetention = require('./src/services/gameHistoryRetentionService');
const logger = require('./src/utils/logger');
const registerMiniAppRoutes = require('./src/web/miniAppRoutes');
const registerBackgroundMusicRoutes = require('./src/web/backgroundMusicRoutes');
const registerWalletRoutes = require('./src/web/walletRoutes');

let server = null;
let isReady = false;
let fallbackCommandsLoaded = false;
let historyRetentionTimer = null;

const COMMAND_MODULES = [
  './src/commands/admin/treasury','./src/commands/admin/promoRtp','./src/commands/admin/broadcast','./src/commands/admin/vip','./src/commands/admin/weeklyPass','./src/commands/admin/maintenance','./src/commands/admin/status','./src/commands/admin/groupApproval','./src/commands/user/start','./src/commands/user/language','./src/commands/user/balance','./src/commands/user/daily','./src/commands/user/gift','./src/commands/user/top10','./src/commands/user/dailyTournament','./src/commands/user/wallet','./src/commands/user/sell','./src/commands/user/webapp','./src/commands/games/slot','./src/commands/games/mines','./src/commands/games/crash','./src/commands/games/dice','./src/commands/games/shan','./src/commands/games/rps','./src/commands/games/blackjack','./src/commands/games/twoD','./src/commands/games/sportsEvent','./src/commands/shop/shop',
];
function moduleExists(modulePath){try{return require.resolve(modulePath); }catch(err){if(err?.code==='MODULE_NOT_FOUND')return false;throw err;}}
function requireLoader(modulePath,label){if(!moduleExists(modulePath))throw new Error(`${label} loader not found: ${modulePath}`);const loader=require(modulePath);if(typeof loader!=='function')throw new TypeError(`${label} loader must export a function: ${modulePath}`);return loader;}
function loadFallbackCommands(targetBot){let loaded=0,skipped=0;for(const modulePath of COMMAND_MODULES){if(!moduleExists(modulePath)){skipped+=1;logger.warn(`Command module not found; skipped: ${modulePath}`);continue;}const registerCommand=require(modulePath);if(typeof registerCommand!=='function')throw new TypeError(`Command module must export a function: ${modulePath}`);registerCommand(targetBot);loaded+=1;}fallbackCommandsLoaded=true;logger.info(`Fallback command loader completed: loaded=${loaded}, skipped=${skipped}`);}
function loadAllModules(targetBot){const loadMiddlewares=requireLoader('./src/middlewares','Middleware');const loadHandlers=requireLoader('./src/handlers','Handler');require('./src/services/giveawayService').register(targetBot);loadMiddlewares(targetBot);if(moduleExists('./src/commands')){const loadCommands=require('./src/commands');if(typeof loadCommands==='function')loadCommands(targetBot);else{logger.warn('./src/commands/index.js does not export a function; using fallback command loader');loadFallbackCommands(targetBot);}}else{logger.warn('./src/commands loader not found; using fallback command loader');loadFallbackCommands(targetBot);}loadHandlers(targetBot);}
function registerRuntimeCommands(targetBot){const modulePath='./src/commands/admin/promoRtp';if(fallbackCommandsLoaded){logger.info('Promo RTP command already handled by fallback command loader; runtime register skipped');return;}if(!moduleExists(modulePath)){logger.warn('Promo RTP command not found; /promortp skipped');return;}const registerPromoRtp=require(modulePath);if(typeof registerPromoRtp!=='function')throw new TypeError(`Promo RTP command must export a function: ${modulePath}`);registerPromoRtp(targetBot);logger.info('Promo RTP command registered');}
async function restoreRuntimeServices(targetBot){const modulePath='./src/services/promoRtpService';if(!moduleExists(modulePath)){logger.warn('Promo RTP service not found; promo timer restore skipped');return;}const promoRtpService=require(modulePath);if(typeof promoRtpService.restorePromoTimers!=='function'){logger.warn('Promo RTP service does not export restorePromoTimers; promo timer restore skipped');return;}try{await promoRtpService.restorePromoTimers(targetBot);logger.info('Promo RTP timers restored');}catch(err){logger.error('Promo RTP timer restore failed',err);}}
function createApp(){const app=express();app.disable('x-powered-by');app.use(createMiniAppHttpPolicy({webOrigin:env.WEB_ORIGIN,extraOrigins:process.env.MINIAPP_ALLOWED_ORIGINS}));app.use(compression({threshold:512,filter(req,res){return req.path.startsWith('/api/mini/') && /^application\/json\b/i.test(String(res.getHeader('Content-Type')||'')) && compression.filter(req,res);}}));app.use(express.json({limit:'2mb'}));const miniAppPublicDir=path.join(__dirname,'public','miniapp');app.use('/miniapp/assets',express.static(miniAppPublicDir,{maxAge:0,etag:false,lastModified:false,setHeaders(res){res.setHeader('Cache-Control','no-store, no-cache, must-revalidate, proxy-revalidate');res.setHeader('Pragma','no-cache');res.setHeader('Expires','0');}}));registerMiniAppRoutes(app,{bot,publicDir:miniAppPublicDir});registerWalletRoutes(app,{bot});registerBackgroundMusicRoutes(app,{bot});app.use('/miniapp',express.static(miniAppPublicDir,{index:false,maxAge:0,etag:false,lastModified:false,setHeaders(res){res.setHeader('Cache-Control','no-store, no-cache, must-revalidate, proxy-revalidate');res.setHeader('Pragma','no-cache');res.setHeader('Expires','0');}}));app.get('/',(req,res)=>res.status(200).send('BIKA Bot OK'));app.get('/health',(req,res)=>{const storageReady=!isDbOneWriteBlocked()&&isHistoryConfigured();const healthy=isReady&&storageReady;return res.status(healthy?200:503).json({ok:healthy,processReady:isReady,bot:getBotInfo()?.username||null,mode:USE_WEBHOOK?'webhook':'polling',db1WriteBlocked:isDbOneWriteBlocked(),db2HistoryReady:isHistoryReady(),uptime:process.uptime(),time:new Date().toISOString()});});return app;}
function handleWebhookUpdate(update){setImmediate(()=>{bot.handleUpdate(update).catch((err)=>logger.error('Webhook update error',err));});}
async function startTelegramBot(app) {
  if (USE_WEBHOOK) {
    const webhookPath = `/telegraf/${env.WEBHOOK_SECRET}`;
    const webhookUrl = env.PUBLIC_URL.replace(/\/+$/, '') + webhookPath;
    app.post(webhookPath, (req, res) => {
      res.sendStatus(200);
      handleWebhookUpdate(req.body);
    });
    await bot.telegram.setWebhook(webhookUrl, {
      max_connections: Number(process.env.WEBHOOK_MAX_CONNECTIONS || 40),
      drop_pending_updates: true,
      allowed_updates: [],
    });
    isReady = true;
    logger.info('Webhook mode enabled');
    return;
  }

  // launch resolves when long polling stops. onLaunch runs after Telegram identifies the bot.
  await bot.launch({ dropPendingUpdates: true, allowedUpdates: [] }, () => {
    isReady = true;
    logger.info('Polling mode enabled');
  });
}
function listen(app){return new Promise((resolve,reject)=>{server=app.listen(env.PORT,()=>{logger.info(`Web server listening on ${env.PORT}`);resolve();});server.once('error',reject);});}
const sportsEventAutoStop = require('./src/services/sportsEventAutoStopService');
const transferLogs = require('./src/services/transferLogService');
const weeklyPassReminders = require('./src/services/weeklyPassReminderService');
let sportsAutoStopStarted = false;

async function main(){
  await connectMongo();
  if (isHistoryConfigured()) startTransactionHistoryOutbox();
  if (isDbOneWriteBlocked()) {
    logger.error('RECOVERY MODE: DB1 is write-blocked by Atlas quota. Bot may start for diagnosis, but transactional writes are blocked.');
  } else {
    await ensureTreasury();
  }
  if (env.DB_TWO_ENABLED && !isHistoryReady()) {
    logger.warn('DB2 ledger is not connected; DB1 transactions will keep durable outbox entries and retry replication when DB2 reconnects. DB2 history reads and reconciliation remain delayed until reconnect.');
  }
  if (isHistoryReady()) {
    await gameHistoryRetention.ensureIndexes();
    gameHistoryRetention.cleanupExpiredGameHistory().catch((err) => logger.error('Game history retention startup cleanup failed', err));
    historyRetentionTimer = setInterval(() => {
      gameHistoryRetention.cleanupExpiredGameHistory().catch((err) => logger.error('Game history retention cleanup failed', err));
    }, 6 * 60 * 60 * 1000);
    historyRetentionTimer.unref?.();
  }
  await initBotInfo();
  transferLogs.start(bot);
  loadAllModules(bot);
  const twoDService = require('./src/services/twoDService');
  await twoDService.init(bot);
  const auctionService = require('./src/services/auctionService');
  auctionService.register(bot);
  await auctionService.init(bot);
  registerRuntimeCommands(bot);
  const app = createApp();
  await listen(app);
  await restoreRuntimeServices(bot);
  await sportsEventAutoStop.startSportsEventAutoStop(bot);
  sportsAutoStopStarted = true;
  weeklyPassReminders.start(bot, registerMiniAppRoutes.publicMiniAppUrl);
  logger.info(`Bot username: @${getBotInfo()?.username||'unknown'}`);
  logger.info(`Owner ID: ${env.OWNER_ID}`);
  await require('./src/services/giveawayService').start(bot);
  await startTelegramBot(app);
}
async function shutdown(signal){logger.info(`Shutdown: ${signal}`);isReady=false;require('./src/services/giveawayService').stop();weeklyPassReminders.stop();transferLogs.stop();if(historyRetentionTimer)clearInterval(historyRetentionTimer);if(sportsAutoStopStarted)sportsEventAutoStop.stopSportsEventAutoStop();try{await stopTransactionHistoryOutbox();}catch(err){logger.warn(`Transaction outbox shutdown warning: ${err?.message||err}`);}try{if(server)await new Promise((resolve)=>server.close(resolve));}catch(err){logger.warn(`HTTP server close warning: ${err?.message||err}`);}try{await bot.stop(signal);}catch(err){logger.warn(`Bot stop warning: ${err?.message||err}`);}try{await closeMongo();}catch(err){logger.warn(`Mongo close warning: ${err?.message||err}`);}process.exit(0);}
process.once('SIGINT',()=>shutdown('SIGINT'));process.once('SIGTERM',()=>shutdown('SIGTERM'));process.on('unhandledRejection',(reason)=>logger.error('UnhandledRejection',reason));process.on('uncaughtException',(err)=>logger.error('UncaughtException',err));main().catch((err)=>{logger.error('BOOT ERROR',err);process.exit(1);});
