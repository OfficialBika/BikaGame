'use strict';
// Browser smoke tests use only local, synthetic fixture data. Never use production credentials.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const express = require('express');
const { chromium } = require('playwright');
const { once } = require('node:events');
const base = path.resolve(__dirname, '../public/miniapp');
const app = express();
app.get(['/miniapp','/miniapp/'], (_,res) => res.sendFile(path.join(base,'index.html')));
app.get(['/miniapp/v2','/miniapp/v2/'], (_,res) => res.sendFile(path.join(base,'v2','index.html')));
app.use('/miniapp',express.static(base));
const limits = { minBet:50,maxBet:10000 };
const segments = Array.from({length:10},(_,index)=>({index,label:String(index+1),color:['#315fba','#9764bb','#26908e'][index%3]}));
const config = {ok:true,coin:'TEST',slot:limits,crash:{...limits,maxMultiplier:10},plinko:{...limits,buckets:Array.from({length:9},(_,index)=>({index,label:'x1'}))},wheel:{...limits,segments,segmentDegrees:36},mines:limits};
const user={id:7,first_name:'Fixture',firstName:'Fixture',username:'fixture',balance:123456,language:'en'};
const mock = {
  '/api/mini/config':config,
  '/api/mini/me':{ok:true,user},
  '/api/mini/background-music':{ok:true,enabled:false},
  '/api/mini/history':{ok:true,items:[]},
  '/api/mini/wallet/transfers':{ok:true,items:[{direction:'sent',amount:50,otherUserId:'8',note:'<b>Memo</b> & မြန်မာ 🎁 👨‍👩‍👧‍👦 🇲🇲 👍🏽',createdAt:'2026-12-06T00:00:00Z'}]},
  '/api/mini/weekly/status':{ok:true,enabled:true,active:true,claimed:false,day:3,daysLeft:5,nextReset:Date.now()+86400000,week:['claimed','missed','today','upcoming','upcoming','upcoming','upcoming']},
  '/api/mini/daily/status':{ok:true,freeAvailable:true,adRemaining:3,entryBlock:null,rewardBlock:null,balance:user.balance},
  '/api/mini/daily/free':{ok:true,amount:15000,balance:user.balance+15000},
  '/api/mini/wallet/stars/packages':{ok:true,enabled:true,rate:60000,packages:[10,20,30,40,50,100].map(stars=>({stars,balance:stars*60000}))},
  '/api/mini/wallet/lookup':{ok:true,wallet:{walletId:'Bika8abcde',firstName:'Recipient'}},
  '/api/mini/wallet':{ok:true,wallet:{balance:user.balance,walletId:'BIKA-FIXTURE',maskedWalletId:'••••TURE'}},
  '/api/mini/mines/status':{ok:true,game:null,balance:user.balance},
  '/api/mini/wheel/daily-status':{ok:true,available:true,baseReward:10,dateKey:'2026-12-06'},
};

async function checkAds(browser, origin) {
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  try {
    const page=await context.newPage();
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    let entries=0, rewards=0, claims=0, count=0, cooldownUntil=0, lastReward=null;
    await page.route('https://telegram.org/**',route=>route.fulfill({contentType:'application/javascript',body:"window.Telegram={WebApp:{initData:'fixture',initDataUnsafe:{user:{id:7,first_name:'Fixture'},start_param:'pay_Bika8abcde'},ready(){window.readyAt=performance.now()},expand(){},showPopup(){},setHeaderColor(){},setBackgroundColor(){}}};"}));
    await page.route('https://sad.adsgram.ai/**',route=>route.fulfill({contentType:'application/javascript',body:"window.Adsgram={init({blockId}){return {show:async()=>{window.adAt=performance.now();await fetch('/fixture-ad?block='+blockId);}}}};"}));
    await page.route('**/fixture-ad?*',async route=>{
      const block=new URL(route.request().url()).searchParams.get('block');
      if(block==='int-123')entries++;
      else if(block==='456'){rewards++;count++;lastReward={claimId:'claim-'+claims,amount:20000};cooldownUntil=Date.now()+1600;}
      await route.fulfill({body:'ok'});
    });
    await page.route('**/api/mini/**',async route=>{
      const p=new URL(route.request().url()).pathname;
      if(p==='/api/mini/daily/status'){
        const ms=Math.max(0,cooldownUntil-Date.now());
        return route.fulfill({json:{ok:true,freeAvailable:false,adRemaining:3-count,entryBlock:'int-123',rewardBlock:'456',balance:user.balance+count*20000,pending:false,pendingRemainingMs:0,cooldown:ms>0,cooldownRemainingMs:ms,lastReward}});
      }
      if(p==='/api/mini/daily/ad/start'){claims++;return route.fulfill({json:{ok:true,claimId:'claim-'+claims}});}
      return route.fulfill({json:mock[p]||{ok:true,items:[]}});
    });
    await page.goto(origin+'/miniapp');
    await page.locator('#transferWallet').waitFor();
    assert.equal(await page.locator('#transferWallet').inputValue(),'Bika8abcde');
    await page.waitForFunction(()=>!!window.Adsgram);
    await page.waitForFunction(()=>window.adAt !== undefined, null, {timeout:6000});
    assert.ok(await page.evaluate(()=>window.adAt-window.readyAt>=2990),'entry ad waits for the three-second splash');
    await page.locator('#bikaSplash').waitFor({state:'hidden',timeout:3000});
    assert.equal(entries,1,'pay launch shows one entry ad');
    await page.locator('#bnpBack').click();
    await page.locator('.home-daily').click();
    for(let i=0;i<3;i++){
      await page.locator('#dailyAd:enabled').waitFor();
      await page.locator('#dailyAd').click();
      await page.waitForFunction(n=>document.querySelector('#dailyResult')?.textContent.includes('Reward received!')&&document.querySelector('#dailyAd')?.textContent.includes(n+'/3'),2-i);
      if(i<2){
        assert.match(await page.locator('#dailyAd').textContent(),/WAIT/);
        await page.locator('#dailyAd:enabled').waitFor({timeout:10000});
        assert.match(await page.locator('#dailyAd').textContent(),/WATCH AD/);
      }
    }
    assert.equal(rewards,3);assert.equal(claims,3);assert.equal(entries,1);
    assert.equal(await page.locator('#dailyAd').isDisabled(),true);
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
}

async function main() {
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({headless:true});
    await checkAds(browser,origin);
    await fs.mkdir('ui-screenshots',{recursive:true});
    for (const width of [320,390,430,768]) {
      const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
      const page=await context.newPage();
      const errors=[],unexpected=[];
      let polls=0,activePolls=0,maxPolls=0,transfers=0,phase='betting',invoiceCount=0,statusChecks=0;
      page.on('pageerror',error=>errors.push(error.stack||error.message));
      await page.route('https://telegram.org/**',route=>route.fulfill({contentType:'application/javascript',body:"window.Telegram={WebApp:{initData:'synthetic-ui-fixture',initDataUnsafe:{user:{id:7,first_name:'Fixture'}},ready(){},expand(){},showPopup(){},openInvoice(url,cb){window.fixtureInvoice=url;cb(window.fixtureInvoiceResult||'cancelled');},setHeaderColor(){},setBackgroundColor(){}}};"}));
      await page.route('**/api/mini/**',async route=>{
        const url=new URL(route.request().url()).pathname;
        if(url==='/api/mini/crash/status'){
          polls++;activePolls++;maxPolls=Math.max(maxPolls,activePolls);
          // A slow fixture exposes overlapping requests, without contacting the real API.
          await new Promise(resolve=>setTimeout(resolve,100));
          await route.fulfill({json:{ok:true,serverNowMs:Date.now(),onlineCount:1,balance:user.balance,history:[],round:{no:1,state:phase,secondsLeft:phase==='betting'?12:0,betSeconds:15,multiplier:phase==='running'?2.4:phase==='crashed'?3.17:1,crashPoint:phase==='crashed'?3.17:null,players:[],playerCount:0,me:{inRound:phase==='running',canCashout:phase==='running'}}}});
          activePolls--;return;
        }
        if(url==='/api/mini/wallet/stars/invoice'){invoiceCount++;assert.deepEqual(route.request().postDataJSON(),{stars:10});await route.fulfill({json:{ok:true,url:'https://t.me/$fixture',payload:'fixture-payment-'+invoiceCount}});return;}
        if(url==='/api/mini/wallet/stars/status'){statusChecks++;assert.equal(route.request().postDataJSON().payload,'fixture-payment-2');await route.fulfill({json:statusChecks===1?{ok:true,credited:false}:{ok:true,credited:true,balance:723456}});return;}
        if(url==='/api/mini/wallet/transfer'){transfers++;const body=route.request().postDataJSON();assert.deepEqual(body,{walletId:'Bika8abcde',amount:50,note:'<b>Memo</b> & မြန်မာ 🎁 👨‍👩‍👧‍👦 🇲🇲 👍🏽'});await route.fulfill({json:{ok:true,senderBalance:123406,note:body.note,notificationSent:true}});return;}
        if(!Object.hasOwn(mock,url)){unexpected.push(url);await route.fulfill({status:400,json:{ok:false,error:'Unexpected fixture route'}});return;}
        await route.fulfill({json:mock[url]});
      });
      const capture=async(label,selector)=>{
        await page.locator(selector).waitFor({state:'visible'});
        assert(await page.locator(selector).evaluate(el=>el.getBoundingClientRect().width<=innerWidth+1),label+' panel wider than viewport');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),label+' document horizontal overflow');
        await page.screenshot({path:'ui-screenshots/'+width+'-'+label+'.png',animations:'disabled'});
      };
      await page.goto(origin+'/miniapp');
      await page.locator('#weeklyTrack [data-state=today]').waitFor();
      assert.equal(await page.locator('#weeklyTrack li').count(),7);
      assert.equal(await page.locator('#weeklyAction').textContent(),'Claim 600,000 Bal');
      await page.locator('#bikaSplash').waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.querySelector('#stickyBalanceText')?.textContent.includes('123,456'));
      await capture('home','#home.active');
      assert.equal(await page.locator('#home .neon-landing').count(),1);
      assert(!/neon/i.test(await page.locator('#home').innerText()));
      assert.match(await page.locator('#home').innerText(),/Bika Game Arena/i);
      assert.equal(await page.locator('#home .widget,#home .game-tile,#home #gameLibrary').count(),0);
      assert(await page.locator('.balance-plus').isVisible());
      assert.equal(await page.locator('.balance-plus svg').count(),1);
      assert.equal(await page.locator('.home-daily-icon svg').count(),1);
      assert.equal(await page.locator('.home-daily-icon .giftbox-icon').count(),1);
      assert.equal(await page.locator('.daily-chevron svg').count(),1);
      const giftGeometry=await page.locator('.home-daily').evaluate(card=>{
        const rect=sel=>card.querySelector(sel).getBoundingClientRect();
        const a=rect('.home-daily-icon'),b=rect('.home-daily-copy'),c=rect('.daily-chevron'),d=rect('.daily-chevron svg'),r=rect('.daily-card-range');
        const cy=x=>x.top+x.height/2,cx=x=>x.left+x.width/2;
        return {aligned:Math.abs(cy(a)-cy(b))<=1&&Math.abs(cy(c)-cy(b))<=1,arrowCentered:Math.abs(cy(c)-cy(d))<=1&&Math.abs(cx(c)-cx(d))<=1,square:Math.abs(c.width-c.height)<=1,nonOverlapping:a.right<=b.left+1&&b.right<=c.left+1,rangeInside:r.left>=b.left-1&&r.right<=b.right+1};
      });
      assert.deepEqual(giftGeometry,{aligned:true,arrowCentered:true,square:true,nonOverlapping:true,rangeInside:true},'Daily Gift layout at '+width+'px');

      assert.match(await page.locator('#home').innerText(),/Powered by Bika/);
      await page.locator('.home-daily').click();
      await page.locator('#dailyFree:enabled').waitFor();
      assert.equal(await page.locator('.daily-neon-card .daily-disc span').count(),6);
      assert.equal(await page.locator('#dailyDisc').getAttribute('data-segments'),'6');
      await capture('daily-bonus','#bikaNavPage.open');
      await page.locator('#dailyFree').click();
      await page.getByText(/15,000 Bal · Reward received/).waitFor();
      await page.locator('#bnpBack').click();
      await page.locator('[data-nav="topup"]').click();
      await page.locator('#starsPackages [data-stars="10"]').waitFor();
      await page.locator('#starsWalletBack').click();
      await page.locator('#bnpBack').click();
      assert.equal(polls,0,'home should not poll rocket');
      await page.evaluate(()=>window.openPanel('crash'));
      await page.waitForFunction(()=>document.querySelector('#rocketScene').classList.contains('betting'));
      assert(await page.locator('#crashStartBtn').isEnabled());
      assert(await page.locator('#cashoutBtn').isDisabled());
      assert.equal(await page.locator('#crash .rocket-head-copy .kicker').textContent(),'BIKA');
      assert.equal(await page.locator('#crash .rocket-head-copy small').textContent(),'Live flight arena');
      assert.equal(await page.locator('#crash .orbit-wordmark').textContent(),'BIKA');
      assert.doesNotMatch(await page.locator('#crash').innerText(), /galaxy/i);
      assert.equal(await page.locator('#orbitTrail stop').count(),3);
      assert.equal(await page.locator('#orbitTrail stop').first().getAttribute('stop-color'),'#f259cf');
      assert.equal(await page.locator('#crash .orbit-stars circle').count(),84);
      assert.equal(await page.locator('#rocketArt .orbit-flame').evaluate(el=>getComputedStyle(el).opacity),'0');
      await capture('rocket-betting','#crash.active');
      phase='running';
      await page.waitForFunction(()=>document.querySelector('#rocketScene').classList.contains('running'));
      assert.equal(await page.locator('#crashMultiplier').textContent(),'x2.40');
      assert(await page.locator('#crashStartBtn').isDisabled());
      assert(await page.locator('#cashoutBtn').isEnabled());
      assert(Number(await page.locator('#rocketArt').getAttribute('data-progress'))>0);
      assert.equal(await page.locator('#rocketArt .orbit-flame').evaluate(el=>getComputedStyle(el).animationName),'none','respect reduced motion');
      assert.equal(await page.locator('#rocketArt .orbit-flame').evaluate(el=>getComputedStyle(el).opacity),'1');
      await capture('rocket-running','#crash.active');
      phase='crashed';
      await page.waitForFunction(()=>document.querySelector('#rocketScene').classList.contains('crashed'));
      assert.equal(await page.locator('#crashMultiplier').textContent(),'x3.17');
      assert(await page.locator('#cashoutBtn').isDisabled());
      assert(await page.locator('#rocketScene .orbit-impact svg').isVisible());
      assert.equal(await page.locator('#rocketArt .orbit-flame').evaluate(el=>getComputedStyle(el).opacity),'0');
      await capture('rocket-crashed','#crash.active');
      phase='no_bets';
      await page.waitForFunction(()=>document.querySelector('#rocketScene').classList.contains('no_bets'));
      assert(await page.locator('#crashStartBtn').isDisabled());
      phase='betting';
      for(const id of ['crash','slot','plinko','wheel','mines']){
        await page.evaluate(id=>window.openPanel(id),id);
        await capture(id,'#'+id+'.active');
      }
      assert.equal(await page.locator('#minesBoard .mine-tile').count(),25);
      assert.equal(await page.locator('#wheelDisk .wheel-mark').count(),10);
      await page.evaluate(()=>window.openPanel('home'));
      // Account overlay routes retain their original action bindings.
      for(const tab of ['games','wallet','history','profile','settings']){
        await page.locator('[data-nav="'+tab+'"]:visible').first().click();
        await capture(tab,'#bikaNavPage.open');
        if(tab==='games'){
          assert.equal(await page.locator('#gamesSearchGrid [data-game]').count(),5);
          await page.locator('#gamesSearchInput').fill('plinko');
          assert.equal(await page.locator('#gamesSearchGrid [data-game]').count(),1);
        }
        if(tab==='wallet'){
          await page.locator('#walletTopup').click();
          await page.locator('#starsPackages [data-stars="10"]').waitFor();
          assert.equal(await page.locator('#starsPackages button').count(),6);
          await capture('stars-packages','#bikaNavPage.open');
          await page.locator('#starsPackages [data-stars="10"]').click();
          await page.getByText('Payment cancelled. No balance was added.',{exact:true}).waitFor();
          assert.equal(statusChecks,0);
          await page.evaluate(()=>{window.fixtureInvoiceResult='paid';});
          await page.locator('#starsPackages [data-stars="10"]').click();
          await page.getByText(/Payment not confirmed yet/).waitFor();
          assert(await page.locator('#starsPackages [data-stars="10"]').isDisabled());
          await page.locator('#starsCheck').click();
          await page.getByText('Payment confirmed. Balance added successfully.',{exact:true}).waitFor();
          assert.equal(invoiceCount,2);assert.equal(statusChecks,2);
          await page.locator('#starsWalletBack').click();
          await page.locator('#walletTransfer').click();
          await capture('transfer','#bikaNavPage.open');
          assert(await page.locator('#transferAmount').isVisible());
          await page.locator('#transferWallet').fill('Bika8abcde');
          await page.locator('#recipientPreview').getByText('Recipient',{exact:true}).waitFor();
          await page.locator('#transferAmount').fill('50');
          assert(await page.locator('#transferConfirm').isDisabled());
          await page.locator('#transferNote').fill('   ');assert(await page.locator('#transferConfirm').isDisabled());
          await page.locator('#transferNote').fill('\u200b');assert(await page.locator('#transferConfirm').isDisabled());
          await page.locator('#transferNote').fill('x'.repeat(201));assert(await page.locator('#transferConfirm').isDisabled());
          await page.locator('#transferNote').fill('<b>Memo</b> & မြန်မာ 🎁 👨‍👩‍👧‍👦 🇲🇲 👍🏽');
          assert(await page.locator('#transferConfirm').isEnabled());
          assert.equal(await page.locator('#transferNote').getAttribute('maxlength'),'400');
          assert.match(await page.locator('#transferNoteCount').textContent(),/\/ 200/);
          await page.locator('#transferConfirm').click();
          await page.getByText('Transfer successful ✓',{exact:true}).waitFor();
          assert.equal(transfers,1);
          await page.locator('#walletTransferHistory').waitFor({state:'visible'});
          await page.locator('#walletTransferHistory').click();
          await page.locator('.transfer-memo span').waitFor();
          assert.equal(await page.locator('.transfer-memo span').textContent(),'<b>Memo</b> & မြန်မာ 🎁 👨‍👩‍👧‍👦 🇲🇲 👍🏽');
          assert.equal(await page.locator('.transfer-memo span b').count(),0);
        }
        await page.locator('#bnpBack').click();
        await page.locator('#bikaNavPage').waitFor({state:'hidden'});
      }
      assert(polls>0,'live fixture was never polled');
      assert.equal(maxPolls,1,'overlapping v1 status requests');
      await page.goto(origin+'/miniapp/v2');
      await page.locator('#bikaSplash').waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.querySelector('#stickyBalanceText')?.textContent.includes('123,456'));
      await capture('v2-home','#home.active');
      for(const id of ['crash','slot','plinko','wheel','mines']){
        await page.evaluate(id=>window.openPanel(id),id);
        await capture('v2-'+id,'#'+id+'.active');
      }
      assert.equal(await page.locator('#home .game-tile,#home .widget').count(),0);
      assert.equal(await page.locator('link[rel="stylesheet"]').count(),1);
      assert.deepEqual(errors,[],'uncaught browser errors at width '+width);
      assert.deepEqual(unexpected,[],'unmocked API calls at width '+width);
      await context.close();
    }
    console.log('Mini App browser smoke tests passed for 320, 390, 430 and 768px.');
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
