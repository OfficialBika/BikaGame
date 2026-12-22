(() => {
  const tg = window.Telegram?.WebApp,
    initData = tg?.initData || '',
    CORE = '/miniapp/app-core.js?v=ads-daily-refresh2',
    esc = (v) =>
      String(v ?? '').replace(/[&<>\"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' })[m]),
    usr = () => tg?.initDataUnsafe?.user || {},
    api = (path, body) => window.api(path, body);
  let currentLocale='en';const MINI_PHRASES=[
['Home','my:ပင်မစာမျက်နှာ|cn:首页|jp:ホーム|kr:홈|fr:Accueil|ru:Главная|hi:होम|ar:الرئيسية'],
['Games','my:ဂိမ်းများ|cn:游戏|jp:ゲーム|kr:게임|fr:Jeux|ru:Игры|hi:गेम्स|ar:الألعاب'],
['Live','my:တိုက်ရိုက်|cn:实时|jp:ライブ|kr:라이브|fr:En direct|ru:Эфир|hi:लाइव|ar:مباشر'],
['Tournament','my:ပြိုင်ပွဲ|cn:锦标赛|jp:トーナメント|kr:토너먼트|fr:Tournoi|ru:Турнир|hi:टूर्नामेंट|ar:البطولة'],
['Leaderboard','my:အဆင့်စာရင်း|cn:排行榜|jp:ランキング|kr:순위표|fr:Classement|ru:Таблица лидеров|hi:लीडरबोर्ड|ar:لوحة المتصدرين'],
['Wallet','my:ပိုက်ဆံအိတ်|cn:钱包|jp:ウォレット|kr:지갑|fr:Portefeuille|ru:Кошелёк|hi:वॉलेट|ar:المحفظة'],
['History','my:မှတ်တမ်း|cn:记录|jp:履歴|kr:기록|fr:Historique|ru:История|hi:इतिहास|ar:السجل'],
['Profile','my:ပရိုဖိုင်|cn:个人资料|jp:プロフィール|kr:프로필|fr:Profil|ru:Профиль|hi:प्रोफ़ाइल|ar:الملف الشخصي'],
['VIP Club','my:VIP ကလပ်|cn:VIP俱乐部|jp:VIPクラブ|kr:VIP 클럽|fr:Club VIP|ru:VIP-клуб|hi:VIP क्लब|ar:نادي VIP'],
['Referral','my:မိတ်ဆက်|cn:推荐|jp:紹介|kr:추천|fr:Parrainage|ru:Рефералы|hi:रेफ़रल|ar:الإحالة'],
['Settings','my:ဆက်တင်များ|cn:设置|jp:設定|kr:설정|fr:Paramètres|ru:Настройки|hi:सेटिंग्स|ar:الإعدادات'],
['Daily Bonus','my:နေ့စဉ်ဆု|cn:每日奖励|jp:デイリーボーナス|kr:일일 보너스|fr:Bonus quotidien|ru:Ежедневный бонус|hi:दैनिक बोनस|ar:المكافأة اليومية'],
['Claim your reward','my:သင့်ဆုကို ရယူပါ|cn:领取奖励|jp:報酬を受け取る|kr:보상을 받으세요|fr:Récupérez votre récompense|ru:Получите награду|hi:अपना इनाम लें|ar:احصل على مكافأتك'],
['PLAY NOW','my:ယခုကစားပါ|cn:立即游戏|jp:今すぐプレイ|kr:지금 플레이|fr:JOUER|ru:ИГРАТЬ|hi:अभी खेलें|ar:العب الآن'],
['Explore Games','my:ဂိမ်းများကြည့်ရန်|cn:探索游戏|jp:ゲームを見る|kr:게임 탐색|fr:Explorer les jeux|ru:Обзор игр|hi:गेम देखें|ar:استكشف الألعاب'],
['Popular Games','my:လူကြိုက်များသောဂိမ်းများ|cn:热门游戏|jp:人気のゲーム|kr:인기 게임|fr:Jeux populaires|ru:Популярные игры|hi:लोकप्रिय गेम|ar:الألعاب الشائعة'],
['View All Games','my:ဂိမ်းအားလုံးကြည့်ရန်|cn:查看全部游戏|jp:すべてのゲーム|kr:모든 게임 보기|fr:Voir tous les jeux|ru:Все игры|hi:सभी गेम देखें|ar:عرض كل الألعاب'],
['Balance','my:လက်ကျန်ငွေ|cn:余额|jp:残高|kr:잔액|fr:Solde|ru:Баланс|hi:बैलेंस|ar:الرصيد'],
['Online','my:အွန်လိုင်း|cn:在线|jp:オンライン|kr:온라인|fr:En ligne|ru:В сети|hi:ऑनलाइन|ar:متصل'],
['Search games, players, or events...','my:ဂိမ်း၊ ကစားသမား သို့မဟုတ် ပွဲများရှာရန်...|cn:搜索游戏、玩家或活动...|jp:ゲーム、プレイヤー、イベントを検索...|kr:게임, 플레이어 또는 이벤트 검색...|fr:Rechercher jeux, joueurs ou événements...|ru:Поиск игр, игроков или событий...|hi:गेम, खिलाड़ी या इवेंट खोजें...|ar:ابحث عن الألعاب أو اللاعبين أو الفعاليات...'],
['No active round','my:လက်ရှိပွဲမရှိသေးပါ|cn:暂无进行中的回合|jp:進行中のラウンドはありません|kr:진행 중인 라운드 없음|fr:Aucun tour actif|ru:Нет активного раунда|hi:कोई सक्रिय राउंड नहीं|ar:لا توجد جولة نشطة'],
['No game history yet','my:ဂိမ်းမှတ်တမ်း မရှိသေးပါ|cn:暂无游戏记录|jp:ゲーム履歴はまだありません|kr:아직 게임 기록이 없습니다|fr:Aucun historique de jeu|ru:Истории игр пока нет|hi:अभी कोई गेम इतिहास नहीं|ar:لا يوجد سجل ألعاب بعد'],
['Free daily spin is available.','my:နေ့စဉ်အခမဲ့လှည့်ခွင့် ရရှိနိုင်ပါတယ်။|cn:每日免费旋转可用。|jp:デイリーフリースピンが利用できます。|kr:일일 무료 스핀이 가능합니다.|fr:Le tour gratuit quotidien est disponible.|ru:Ежедневный бесплатный спин доступен.|hi:दैनिक मुफ्त स्पिन उपलब्ध है।|ar:اللفة اليومية المجانية متاحة.'],
['Free spin already claimed today.','my:ဒီနေ့ အခမဲ့လှည့်ခွင့် ရယူပြီးပါပြီ။|cn:今天的免费旋转已领取。|jp:本日の無料スピンは受取済みです。|kr:오늘 무료 스핀을 이미 받았습니다.|fr:Le tour gratuit du jour a déjà été réclamé.|ru:Бесплатный спин на сегодня уже получен.|hi:आज का मुफ्त स्पिन पहले ही लिया जा चुका है।|ar:تم استلام اللفة المجانية اليوم بالفعل.']
];const MINI_TRANSLATION_SOURCE = new WeakMap();
function miniTranslate(value,lang=currentLocale){let out=String(value??'');const pairs=MINI_PHRASES.map(([src,rest])=>{const vals={en:src};for(const part of rest.split('|')){const i=part.indexOf(':');if(i>0)vals[part.slice(0,i)]=part.slice(i+1)}return {src,vals}}).sort((a,b)=>Math.max(b.src.length,...Object.values(b.vals).map(x=>x.length))-Math.max(a.src.length,...Object.values(a.vals).map(x=>x.length)));for(const p of pairs){for(const v of Object.values(p.vals)){if(v&&v!==p.src)out=out.split(v).join(p.src)}}for(const p of pairs){const v=p.vals[lang]||p.src;if(v!==p.src)out=out.split(p.src).join(v)}return out}
function applyStaticMiniTranslations(root=document.body){const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentElement;if(!p||/^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(p.tagName)||p.closest('[data-no-mini-translate]'))return NodeFilter.FILTER_REJECT;return NodeFilter.FILTER_ACCEPT}});const nodes=[];while(walk.nextNode())nodes.push(walk.currentNode);nodes.forEach(n=>{if(!MINI_TRANSLATION_SOURCE.has(n))MINI_TRANSLATION_SOURCE.set(n,n.nodeValue);const value=miniTranslate(MINI_TRANSLATION_SOURCE.get(n));if(n.nodeValue!==value)n.nodeValue=value});root.querySelectorAll?.('input[placeholder],button[aria-label]').forEach(el=>{for(const attr of ['placeholder','aria-label'])if(el.hasAttribute(attr)){const store=el.__miniTranslationSources||(el.__miniTranslationSources={});if(!(attr in store))store[attr]=el.getAttribute(attr);const value=miniTranslate(store[attr]);if(value!==el.getAttribute(attr))el.setAttribute(attr,value)}})}window.bikaTranslateText=miniTranslate;window.bikaSetLocale=lang=>{currentLocale=String(lang||'en').toLowerCase();document.documentElement.lang=currentLocale;document.documentElement.dir=currentLocale==='ar'?'rtl':'ltr';applyStaticMiniTranslations()};

  const MIN_SPLASH_MS = 3000;
  let splashMinimum;
  async function finishSplash() {
    await splashMinimum;
    const splash = document.getElementById('bikaSplash');
    if (!splash || splash.classList.contains('is-leaving')) return;
    document.body.classList.add('bika-app-ready');
    splash.classList.add('is-leaving');
    document.body.classList.remove('bika-splash-lock');
    setTimeout(() => splash.remove(), 520);
  }
  function page() {
    let p = document.getElementById('bikaNavPage');
    if (p) return p;
    p = document.createElement('div');
    p.id = 'bikaNavPage';
    p.innerHTML =
      '<div class="bnp-shell"><header class="bnp-top"><button class="bnp-back" id="bnpBack" aria-label="Back">‹</button><div class="bnp-title"><small>BIKA PREMIUM</small><h1 id="bnpTitle">Page</h1></div></header><main class="bnp-content" id="bnpContent"></main></div>';
    document.body.appendChild(p);
    p.querySelector('#bnpBack').onclick = closePage;
    p.addEventListener('keydown', event => { if (event.key === 'Escape') closePage(); });
    return p;
  }
  function closePage() {
    let p = document.getElementById('bikaNavPage');
    if (!p) return;
    p.classList.remove('open');
    document.querySelector('.app-shell')?.removeAttribute('inert');
    document.body.style.overflow = '';
    document.dispatchEvent(new Event('bika:page'));
    setTimeout(() => {
      if (!p.classList.contains('open')) p.style.display = 'none';
    }, 260);
  }
  function openPage(title, html) {
    let p = page();
    p.style.display = 'block';
    p.dataset.pageKey = title.toLowerCase();
    p.querySelector('#bnpTitle').textContent = title;
    p.querySelector('#bnpContent').innerHTML = html;
    p.classList.add('open');
    document.querySelector('.app-shell')?.setAttribute('inert','');
    p.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    document.dispatchEvent(new Event('bika:page'));
    applyStaticMiniTranslations(p);
    p.querySelectorAll('[data-page-back]').forEach((b) => (b.onclick = closePage));
  }
  function toast(msg) {
    try {
      if (!tg?.showPopup) return alert(msg);
      tg.showPopup({ title: 'Bika Wallet', message: msg, buttons: [{ type: 'ok' }] });
    } catch (_) {
      alert(msg);
    }
  }
  async function transfer(prefill = '') {
    openPage(
      'Transfer Balance',
      '<div class="bnp-kicker">BIKA PAY</div><h2 class="bnp-heading">Send Balance</h2><section class="bnp-card wallet-card"><div class="wallet-label">YOUR AVAILABLE BALANCE</div><div class="bnp-balance" id="transferBalance">Loading…</div><div class="transfer-balance-hint">Available to transfer from your wallet</div><label for="transferWallet" class="wallet-label transfer-recipient-label">RECIPIENT WALLET ID</label><input id="transferWallet" class="wallet-input" autocomplete="off" autocapitalize="characters" placeholder="Bika527286282bdkqx" value="' +
        esc(prefill) +
        '"><div id="recipientPreview" class="recipient-preview"></div><label for="transferAmount" class="wallet-label transfer-amount-label">AMOUNT</label><input id="transferAmount" class="wallet-input" inputmode="numeric" type="number" min="1" step="1" placeholder="Enter amount"><label for="transferNote" class="wallet-label transfer-note-label">NOTE (REQUIRED)</label><textarea id="transferNote" class="wallet-input transfer-note-input" maxlength="400" rows="3" required placeholder="Enter a transfer note" aria-describedby="transferNoteHint"></textarea><div id="transferNoteHint" class="transfer-note-hint"><span>Visible to the recipient, transfer history and private Transfer Logs admins. Do not enter sensitive information.</span><output id="transferNoteCount" for="transferNote">0 / 200</output></div><div class="transfer-actions"><button class="bnp-action secondary" id="transferCancel">CANCEL</button><button class="bnp-action" id="transferConfirm" disabled>CONFIRM TRANSFER</button></div><div id="transferStatus" class="wallet-status"></div></section>'
    );
    const wid = document.getElementById('transferWallet'),
      preview = document.getElementById('recipientPreview'),
      amount = document.getElementById('transferAmount'),
      note = document.getElementById('transferNote'),
      noteCount = document.getElementById('transferNoteCount'),
      status = document.getElementById('transferStatus'),
      balanceEl = document.getElementById('transferBalance');
    let target = null,
      timer = null,
      currentBalance = null, submitting = false;
    const confirmButton = document.getElementById('transferConfirm');
    const hasNote = () => Boolean(note.value.trim().replace(/[\p{White_Space}\p{Default_Ignorable_Code_Point}]/gu,''));
    function updateConfirm(){const count=Array.from(note.value).length;noteCount.textContent=`${count} / 200`;note.setAttribute('aria-invalid',String(!hasNote()||count>200));confirmButton.disabled=submitting||!hasNote()||count>200;}
    async function lookup() {
      const value = wid.value.trim().toUpperCase();
      target = null;
      preview.innerHTML = '';
      status.textContent = '';
      clearTimeout(timer);
      if (!value) return;
      timer = setTimeout(async () => {
        try {
          const d = await api('/api/mini/wallet/lookup', { walletId: value });
          if (value !== wid.value.trim().toUpperCase()) return;
          target = d.wallet;
          const name =
            [target.firstName, target.lastName].filter(Boolean).join(' ') || target.username || 'Bika Player';
          preview.innerHTML =
            '<div class="recipient-avatar">' +
            (target.photoUrl
              ? '<img src="' + esc(target.photoUrl) + '" alt="">'
              : '<span>' + esc(name.slice(0, 2).toUpperCase()) + '</span>') +
            '</div><div><b>' +
            esc(name) +
            '</b><small>' +
            esc(target.username ? '@' + target.username : 'Bika Player') +
            '</small></div>';
        } catch (e) {
          if (value !== wid.value.trim().toUpperCase()) return;
          target = null;
          preview.innerHTML = '<div class="recipient-error">' + esc(e.message) + '</div>';
        }
      }, 250);
    }
    wid.oninput = lookup;
    note.oninput = updateConfirm;
    updateConfirm();
    document.getElementById('transferCancel').onclick = closePage;
    document.getElementById('transferConfirm').onclick = async () => {
      const value = wid.value.trim().toUpperCase(),
        amt = Number(amount.value);
      if (!target || String(target.walletId || '').toUpperCase() !== value)
        return (status.textContent = 'Valid recipient Wallet ID ကိုရွေးပါ။');
      if (!Number.isSafeInteger(amt) || amt <= 0) return (status.textContent = 'Transfer amount ထည့်ပါ။');
      if (currentBalance !== null && amt > currentBalance) { status.textContent = 'Balance မလုံလောက်ပါ။'; window.bikaShowBalanceNotice?.(); return; }
      const btn = document.getElementById('transferConfirm');
      const memo = note.value.trim();
      if (submitting || !hasNote()) return (status.textContent = 'A transfer note is required.');
      if (Array.from(note.value).length > 200) return (status.textContent = 'Note must be 200 characters or fewer.');
      submitting = true;
      btn.disabled = true;
      wid.disabled = amount.disabled = note.disabled = true;
      status.textContent = 'Processing transfer…';
      try {
        const d = await api('/api/mini/wallet/transfer', { walletId: target.walletId, amount: amt, note: memo });
        currentBalance = Number(d.senderBalance ?? currentBalance - amt);
        setBalance(currentBalance);
        balanceEl.textContent = currentBalance.toLocaleString();
        status.textContent = d.notificationSent === false ? 'Transfer successful ✓ · Recipient DM unavailable.' : 'Transfer successful ✓';
        toast(`${amt.toLocaleString()} balance ကို ပို့ပြီးပါပြီ။${d.notificationSent === false ? ' လက်ခံသူဆီ Bot အသိပေးစာ မပို့နိုင်ပါ။' : ''}`);
        setTimeout(() => {
          if (status.isConnected && document.getElementById('bikaNavPage')?.classList.contains('open')) wallet();
        }, 700);
      } catch (e) {
        status.textContent = e.message;
        submitting = false;
        wid.disabled = amount.disabled = note.disabled = false;
        updateConfirm();
      }
    };
    if (prefill) lookup();
    try {
      const d = await api('/api/mini/wallet');
      currentBalance = Number(d.wallet?.balance || 0);
      balanceEl.textContent = currentBalance.toLocaleString();
    } catch (e) {
      balanceEl.textContent = '—';
    }
  }
  async function topup() {
    openPage('Top Up Balance','<div class="bnp-kicker">BIKA PAY</div><h2 class="bnp-heading">Top Up Balance</h2><section class="bnp-card stars-topup-card"><div class="stars-topup-heading"><span aria-hidden="true">★</span><div><h3>Telegram Stars</h3><small>Official Telegram checkout</small></div></div><p id="starsRate" class="wallet-status">Checking availability…</p><div id="starsPackages" class="stars-package-grid"></div><div id="starsStatus" class="wallet-status" role="status" aria-live="polite"></div><button id="starsCheck" class="bnp-action secondary" hidden>CHECK PAYMENT STATUS</button><button id="starsWalletBack" class="bnp-action secondary">BACK TO WALLET</button><small>Payment help: /paysupport in the BIKA bot.</small></section>');
    const grid=document.getElementById('starsPackages'),rate=document.getElementById('starsRate'),status=document.getElementById('starsStatus'),check=document.getElementById('starsCheck');
    document.getElementById('starsWalletBack').onclick=wallet;
    let active=false,payload=null,checking=false;
    function lock(value){active=value;grid.querySelectorAll('button').forEach(b=>b.disabled=value);}
    async function verify(){
      if(!payload||checking||!status.isConnected)return;
      checking=true;check.disabled=true;status.textContent='Checking Telegram payment confirmation…';
      try{
        const result=await api('/api/mini/wallet/stars/status',{payload});
        if(!status.isConnected)return;
        if(result.credited){
          setBalance(result.balance);
          status.textContent='Payment confirmed. Balance added successfully.';
          payload=null;check.hidden=true;lock(false);
        }else{
          status.textContent='Payment not confirmed yet. Do not pay again for the same purchase. Check status or contact /paysupport with your receipt.';
          check.hidden=false;
        }
      }catch(e){if(status.isConnected)status.textContent=e.message+' · Check again or contact /paysupport.';}
      finally{checking=false;check.disabled=false;}
    }
    check.onclick=verify;
    try{
      const d=await api('/api/mini/wallet/stars/packages');
      if(!grid.isConnected)return;
      if(!d.enabled){rate.textContent='Stars Top Up is currently unavailable.';status.textContent='Payments are not enabled for this Mini App.';return;}
      if(!tg?.openInvoice){rate.textContent='Open this Mini App in an updated Telegram client.';return;}
      rate.textContent='1 Star = '+Number(d.rate).toLocaleString()+' Bal';
      const packs=Array.isArray(d.packages)?d.packages:[];
      for(const p of packs){
        const b=document.createElement('button');b.type='button';b.className='stars-package';b.dataset.stars=String(p.stars);
        const title=document.createElement('strong');title.textContent='★ '+p.stars+' Stars';
        const amount=document.createElement('span');amount.textContent=Number(p.balance).toLocaleString()+' Bal';b.append(title,amount);grid.append(b);
        b.onclick=async()=>{
          if(active||!status.isConnected)return;
          lock(true);status.textContent='Opening Telegram checkout…';
          try{
            const invoice=await api('/api/mini/wallet/stars/invoice',{stars:p.stars});
            if(!status.isConnected)return;
            payload=invoice.payload;
            tg.openInvoice(invoice.url,async result=>{
              if(!status.isConnected)return;
              if(result==='paid'||result==='pending'){check.hidden=false;await verify();}
              else if(result==='cancelled'){payload=null;status.textContent='Payment cancelled. No balance was added.';lock(false);}
              else {check.hidden=false;status.textContent='Payment status unknown. Check the receipt before retrying.';}
            });
          }catch(e){if(status.isConnected){status.textContent=e.message; if(payload)check.hidden=false;else lock(false);}}
        };
      }
    }catch(e){if(status.isConnected)status.textContent=e.message;}
  }

  async function wallet() {
    openPage(
      'Wallet',
      '<div class="bnp-kicker">BIKA FINANCE</div><h2 class="bnp-heading">Your Wallet</h2><section class="bnp-card wallet-card"><div class="wallet-label">AVAILABLE BALANCE</div><div class="bnp-balance" id="walletBalance">Loading…</div><div class="wallet-id-row"><div><span class="wallet-label">WALLET ID</span><b id="walletIdValue">••••••••••</b></div><button id="walletEye" class="wallet-eye" aria-label="Reveal wallet id">◉</button></div><div class="bnp-actions"><button class="bnp-action" id="walletTopup">TOP UP BALANCE</button><button class="bnp-action secondary" id="walletTransfer">TRANSFER BALANCE</button></div></section><div class="bnp-stat-grid"><div class="bnp-stat"><span>ACCOUNT</span><b>Telegram Wallet</b></div><div class="bnp-stat"><span>STATUS</span><b>Active</b></div><div class="bnp-stat"><span>SECURITY</span><b>Protected</b></div></div>'
    );
    const balanceEl = document.getElementById('walletBalance'),
      idEl = document.getElementById('walletIdValue'),
      eye = document.getElementById('walletEye');
    document.getElementById('walletTransfer').onclick = () => transfer();
    document.getElementById('walletTopup').onclick = () => topup();
    try {
      const d = await api('/api/mini/wallet');
      const w = d.wallet;
      balanceEl.textContent = Number(w.balance || 0).toLocaleString();
      let shown = false;
      eye.onclick = async () => {
        shown = !shown;
        idEl.textContent = shown ? w.walletId : w.maskedWalletId;
        eye.textContent = shown ? '◉' : '◎';
        if (shown) {
          try {
            if (!navigator.clipboard) return;
            await navigator.clipboard.writeText(w.walletId);
            toast('Wallet ID ကို copy လုပ်ပြီးပါပြီ။');
          } catch (_) {}
        } else idEl.textContent = w.maskedWalletId;
      };
    } catch (e) {
      balanceEl.textContent = '—';
      idEl.textContent = 'Unable to load wallet';
    }
  }
  function history() {
    openPage(
      'History',
      '<div class="bnp-kicker">BIKA ACTIVITY</div><h2 class="bnp-heading">Game History</h2><div class="history-toolbar"><span class="wallet-label">RECENT ACTIVITY</span><button class="history-refresh" id="bnpRefresh">REFRESH</button></div><div class="bnp-history" id="bnpHistory"><div class="bnp-empty">Loading activity…</div></div>'
    );
    async function load() {
      let el = document.getElementById('bnpHistory');
      if (!el) return;
      el.innerHTML = '<div class="bnp-empty">Loading activity…</div>';
      try {
        let d = await api('/api/mini/history', { game: 'all', limit: 60 }),
          a = d.items || [];
        el.innerHTML =
          a
            .map((x) => {
              let n = Number(x.net || 0),
                sign = n > 0 ? '+' : '';
              return (
                '<div class="bnp-history-row"><div><b>' +
                esc(x.label || x.outcome || x.game || 'Game') +
                '</b><span>' +
                esc(x.title || x.game || 'Game') +
                '</span></div><strong>' +
                sign +
                n.toLocaleString() +
                '</strong></div>'
              );
            })
            .join('') || '<div class="bnp-empty">No game history yet.</div>';
      } catch (e) {
        el.innerHTML = '<div class="bnp-empty">Unable to load history.</div>';
      }
    }
    document.getElementById('bnpRefresh').onclick = load;
    load();
  }
  function profile() {
    let x = usr(),
      n = [x.first_name, x.last_name].filter(Boolean).join(' ') || x.username || 'Bika Player',
      avatar = x.photo_url
        ? '<img src="' + esc(x.photo_url) + '" alt="Profile">'
        : '<b>' + esc(n.slice(0, 2).toUpperCase()) + '</b>',
      handle = x.username ? '@' + esc(x.username) : 'Telegram account';
    openPage(
      'Profile',
      '<div class="bnp-kicker">TELEGRAM ACCOUNT</div><h2 class="bnp-heading">Profile</h2><section class="bnp-card profile-banner"><div class="profile-avatar-xl">' +
        avatar +
        '</div><div><div class="profile-name">' +
        esc(n) +
        '</div><div class="profile-handle">' +
        handle +
        '</div></div></section><div class="profile-fields"><div class="profile-field"><span>USER ID</span><b>' +
        esc(x.id || '—') +
        '</b></div><div class="profile-field"><span>LANGUAGE</span><b>' +
        esc(x.language_code || '—') +
        '</b></div><div class="profile-field"><span>PREMIUM</span><b>' +
        (x.is_premium ? 'YES' : 'NO') +
        '</b></div><div class="profile-field"><span>BALANCE</span><b>' +
        esc(document.getElementById('stickyBalanceText')?.textContent || '—') +
        '</b></div></div>'
    );
  }
  function games(query='') {
    const all=[['crash','Rocket Crash','Live multiplayer rounds'],['slot','Premium Slot','Lucky reels'],['plinko','Plinko','Drop game'],['wheel','Lucky Wheel','Daily rewards'],['mines','Web Mines','Gem discovery']];
    const cards=items=>items.map(([id,title,desc])=>'<article class="games-page-card game-card-'+id+'"><div class="library-art '+id+'-art"><span class="library-orbit" aria-hidden="true"></span><svg viewBox="0 0 160 120" aria-hidden="true"><use href="#art-'+id+'"/></svg></div><strong>'+title+'</strong><span>'+desc+'</span><button data-game="'+id+'">OPEN GAME</button></article>').join('');
    const matches=term=>all.filter(x=>x.slice(1).join(' ').toLowerCase().includes(term.trim().toLowerCase()));
    const visible=matches(String(query||''));
    openPage('Games','<div class="games-neon-header"><div class="bnp-kicker">BIKA GAME LIBRARY</div><h2 class="bnp-heading">Choose a Game</h2><p>Discover the Arena</p></div><label class="games-search-label" for="gamesSearchInput">SEARCH GAMES</label><input id="gamesSearchInput" class="wallet-input games-search-input" type="search" placeholder="Find a game..." value="'+esc(query)+'" autocomplete="off"><div class="games-search-meta" id="gamesSearchMeta">'+visible.length+' games available</div><div class="games-page-grid" id="gamesSearchGrid">'+cards(visible)+'</div><div class="games-search-empty" id="gamesSearchEmpty" '+(visible.length?'hidden':'')+'>No games match your search.</div>');
    const input=document.getElementById('gamesSearchInput'),grid=document.getElementById('gamesSearchGrid'),meta=document.getElementById('gamesSearchMeta'),empty=document.getElementById('gamesSearchEmpty');
    input.oninput=()=>{const items=matches(input.value);grid.innerHTML=cards(items);meta.textContent=items.length+' games available';empty.hidden=items.length>0;};
    grid.onclick=event=>{const b=event.target.closest('[data-game]');if(b){closePage();window.openPanel?.(b.dataset.game);}};
  }
  function top() {
    let x = usr(),
      a = document.getElementById('avatarText'),
      n = document.getElementById('playerNameText'),
      name = [x.first_name, x.last_name].filter(Boolean).join(' ') || x.username || 'Bika Player';
    if (n) n.textContent = name;
    if (a) {
      a.style.backgroundImage = 'none';
      a.innerHTML = x.photo_url
        ? '<img class="tg-top-avatar" src="' + esc(x.photo_url) + '" alt="">'
        : esc(name.slice(0, 2).toUpperCase());
    }
  }
  async function music() {
    if (!initData) return;
    const headers = { 'X-Telegram-Init-Data': initData };
    const response = await fetch(window.BikaApiUrl('/api/mini/background-music'), { headers, redirect: 'error' });
    if (!response.ok) return;
    const track = await response.json();
    if (!track.enabled) return;
    const audio = new Audio();
    audio.id = 'bikaBackgroundMusic';
    audio.loop = true;
    document.body.appendChild(audio);

    let loading;
    async function sync() {
      if (!AudioFX.isEnabled()) {
        audio.pause();
        return;
      }
      if (!loading) {
        loading = fetch(window.BikaApiUrl(track.url), { headers, redirect: 'error' })
          .then(async (response) => {
            if (!response.ok) throw new Error('Audio unavailable');
            audio.src = URL.createObjectURL(await response.blob());
          })
          .catch((err) => {
            loading = null;
            throw err;
          });
      }
      await loading;
      if (AudioFX.isEnabled()) {
        audio.volume = Number(document.getElementById('musicVolume')?.value ?? 100) / 100;
        await audio.play();
      }
    }
    const update = () => sync().catch(() => {});
    document.getElementById('soundToggleBtn')?.addEventListener('click', update);
    document.getElementById('musicVolume')?.addEventListener('input', update);
    document.addEventListener('pointerdown', update, { once: true });
    update();
  }
  function settings(){openPage(miniTranslate('Settings'),'<div class="bnp-kicker">BIKA PREFERENCES</div><h2 class="bnp-heading">Language</h2><section class="bnp-card wallet-card"><label class="wallet-label" for="miniLanguage">DISPLAY LANGUAGE</label><select id="miniLanguage" class="wallet-input"><option value="my">🇲🇲 မြန်မာ</option><option value="en">🇬🇧 English</option><option value="cn">🇨🇳 中文</option><option value="jp">🇯🇵 日本語</option><option value="kr">🇰🇷 한국어</option><option value="fr">🇫🇷 Français</option><option value="ru">🇷🇺 Русский</option><option value="hi">🇮🇳 हिन्दी</option><option value="ar">🇸🇦 العربية</option></select><div id="miniLanguageStatus" class="wallet-status"></div></section>');const select=document.getElementById('miniLanguage'),status=document.getElementById('miniLanguageStatus');select.value=currentLocale;select.onchange=async()=>{select.disabled=true;status.textContent='Saving…';try{await api('/api/mini/language',{language:select.value});currentLocale=select.value;window.bikaSetLocale(currentLocale);status.textContent=miniTranslate('Language saved',currentLocale);toast(status.textContent)}catch(e){status.textContent=e.message}finally{select.disabled=false}}}

  let adSDK, entryAttempted=false;
  function loadAds(){
    if(window.Adsgram)return Promise.resolve(window.Adsgram);
    if(!adSDK)adSDK=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='https://sad.adsgram.ai/js/sad.min.js';s.async=true;
      const timeout=setTimeout(()=>{s.remove();reject(new Error('Ad service unavailable'));},8000);
      s.onload=()=>{clearTimeout(timeout);window.Adsgram?resolve(window.Adsgram):reject(new Error('Ad SDK unavailable'));};
      s.onerror=()=>{clearTimeout(timeout);s.remove();reject(new Error('Ad service unavailable'));};document.head.appendChild(s);
    }).catch(e=>{adSDK=null;throw e;});
    return adSDK;
  }
  // Bound the wait for the first frame, never the duration of a playing ad.
  async function payEntryAd(canShow) {
    const timeout = Symbol('timeout');
    let timer, controller, started;
    const deadline = new Promise(resolve => {
      timer = setTimeout(() => resolve(timeout), 5000);
    });
    try {
      const sdkReady = loadAds().catch(() => null);
      const status = await Promise.race([api('/api/mini/daily/status'), deadline]);
      if (status === timeout || !status.entryBlock || !canShow()) return;
      await splashMinimum;
      const sdk = await Promise.race([sdkReady, deadline]);
      if (!sdk || sdk === timeout || !canShow() || document.hidden) return;
      controller = sdk.init({blockId: status.entryBlock});
      const firstFrame = new Promise(resolve => { started = () => resolve(true); });
      controller.addEventListener?.('onStart', started);
      const result = await Promise.race([controller.show(), firstFrame, deadline]);
      if (result === timeout) controller.destroy?.();
    } finally {
      clearTimeout(timer);
      controller?.removeEventListener?.('onStart', started);
    }
  }

  async function entryAd(target='home'){
    if(entryAttempted)return;entryAttempted=true;
    const payEntry=target==='pay';
    const dailyEntry=target==='daily';
    const payForm=payEntry?document.getElementById('transferWallet'):null;
    const dailyForm=dailyEntry?document.getElementById('dailyResult'):null;
    const nav=document.getElementById('bikaNavPage');
    let interacted=false;
    const onInteraction=()=>{interacted=true;};
    const events=['pointerdown','keydown','input'];
    if(payForm||dailyForm)for(const name of events)nav?.addEventListener(name,onInteraction,true);
    const canShow=()=>payEntry
      ? !!payForm && payForm.isConnected && nav?.classList.contains('open') && document.getElementById('transferWallet')===payForm && !interacted && !document.getElementById('transferAmount')?.value && !document.getElementById('transferNote')?.value && !payForm.disabled
      : dailyEntry
        ? !!dailyForm && dailyForm.isConnected && nav?.classList.contains('open') && document.getElementById('dailyResult')===dailyForm && !interacted
        : document.body.dataset.bikaGame==='home'&&!document.getElementById('bikaNavPage')?.classList.contains('open');
    try{
      if (payEntry) {
        if (!canShow()) return;
        nav.inert = true;
        try { await payEntryAd(canShow); }
        finally { await splashMinimum; nav.inert = false; }
        return;
      }
      const d=await api('/api/mini/daily/status');
      if(!d.entryBlock||!canShow())return;
      const sdk=await loadAds();
      await splashMinimum;
      if(!canShow())return;
      await sdk.init({blockId:d.entryBlock}).show();
    }finally{if(payForm||dailyForm)for(const name of events)nav?.removeEventListener(name,onInteraction,true);}
  }
  async function daily(){
    openPage('Daily Bonus','<div class="bnp-kicker">BIKA REWARDS</div><h2 class="bnp-heading">Daily Bonus</h2><section class="bnp-card daily-neon-card"><div class="daily-prize-banner"><span>DAILY REWARDS</span><strong>Spin &amp; Collect</strong><small>Up to 330,000 Bal per day</small></div><div class="daily-wheel-wrap"><div class="daily-disc" id="dailyDisc"></div><div class="daily-hub"><span>★</span><small>BIKA</small></div><div class="daily-pointer"></div></div><div class="daily-result" id="dailyResult" role="status" aria-live="polite">Loading rewards…</div><div class="daily-actions"><button class="bnp-action" id="dailyFree" disabled>FREE SPIN · 0/1</button><button class="bnp-action secondary" id="dailyAd" disabled>WATCH AD · 0/3</button><button class="bnp-action secondary" id="dailyRefresh">CHECK REWARD STATUS</button></div><p class="daily-meta">Free: 5,000–30,000 Bal · Ads: 20,000–100,000 Bal<br>Resets at midnight Myanmar time.</p></section>');
    const disc=document.getElementById('dailyDisc'),free=document.getElementById('dailyFree'),ad=document.getElementById('dailyAd'),result=document.getElementById('dailyResult'),refresh=document.getElementById('dailyRefresh');
    let d,busy=false,rotation=0,timer=null,cooldownDeadline=0,pendingDeadline=0;
    const freeValues=[5000,10000,15000,20000,25000,30000],adValues=[20000,40000,60000,80000,100000];
    const active=()=>result.isConnected&&document.getElementById('bikaNavPage')?.classList.contains('open')&&document.getElementById('dailyResult')===result;
    const stopTimer=()=>{clearTimeout(timer);timer=null;};
    function leavePage(){if(active())return;stopTimer();document.removeEventListener('bika:page',leavePage);}
    document.addEventListener('bika:page',leavePage);
    function labels(values){disc.replaceChildren();disc.dataset.segments=String(values.length);values.forEach((v,i)=>{const el=document.createElement('span');el.style.setProperty('--angle',i*360/values.length+'deg');const label=document.createElement('b');label.textContent=v/1000+'K';el.append(label);disc.append(el);});}
    labels(freeValues);
    function render(){
      if(!active())return;
      free.textContent='FREE SPIN · '+(d?.freeAvailable?1:0)+'/1';
      const remaining=d?.adRemaining||0;
      const seconds=Math.max(0,Math.ceil((cooldownDeadline-Date.now())/1000));
      const countdown=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
      ad.textContent=!d?.rewardBlock?'ADS NOT AVAILABLE':d.pending?'CONFIRMING · '+remaining+'/3':d.cooldown&&remaining?'WAIT '+countdown+' · '+remaining+'/3':'WATCH AD · '+remaining+'/3';
      free.disabled=busy||!d?.freeAvailable;
      ad.disabled=busy||!d?.rewardBlock||!!d.freeAvailable||!remaining||!!d.pending||!!d.cooldown;
      refresh.disabled=busy;
    }
    function rewardMessage(reward){return '+'+Number(reward.amount).toLocaleString()+' Bal · Reward received!';}
    function applyStatus(x){
      const previous=d;
      d=x;
      cooldownDeadline=Date.now()+(x.cooldown?Math.max(0,Number(x.cooldownRemainingMs)||5000):0);
      pendingDeadline=Date.now()+(x.pending?Math.max(0,Number(x.pendingRemainingMs)||10000):0);
      if(!active())return;
      if(x.balance!=null)setBalance(x.balance);
      if(previous?.pending&&!x.pending){
        result.textContent=x.lastReward?.claimId&&x.lastReward.claimId!==previous.lastReward?.claimId?rewardMessage(x.lastReward):'No new reward confirmed. Check availability.';
      }
      render();
    }
    async function status(){const x=await api('/api/mini/daily/status');applyStatus(x);return x;}
    function schedule(){
      stopTimer();
      if(!active()||busy||!d?.rewardBlock||!d.adRemaining)return;
      if(d.pending){
        timer=setTimeout(autoStatus,Math.max(250,Math.min(10000,pendingDeadline-Date.now()+100)));
      }else if(d.cooldown){
        const left=cooldownDeadline-Date.now();
        timer=setTimeout(()=>{if(!active()||busy)return;render();if(Date.now()>=cooldownDeadline)autoStatus();else schedule();},Math.max(100,Math.min(1000,left)));
      }
    }
    async function autoStatus(){
      if(!active()||busy)return;
      stopTimer();busy=true;render();
      let failed=false;
      try{await status();}catch(e){failed=true;if(active())result.textContent=e.message;}
      finally{busy=false;render();if(active()&&failed){timer=setTimeout(autoStatus,10000);}else schedule();}
    }
    async function animate(amount,values){labels(values);const index=values.indexOf(amount);const target=(360-index*360/values.length)%360;rotation+=1440+(target-rotation%360+360)%360;disc.style.transform='rotate('+rotation+'deg)';await new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?0:2850));}
    async function run(task){
      if(busy||!active())return;
      stopTimer();busy=true;render();
      try{await task();}catch(e){if(active())result.textContent=e.message;}
      finally{
        if(active())try{await status();}catch(e){if(active())result.textContent=e.message;}
        busy=false;render();schedule();
      }
    }
    free.onclick=()=>run(async()=>{result.textContent='Spinning…';const x=await api('/api/mini/daily/free');await animate(x.amount,freeValues);if(!active())return;setBalance(x.balance);result.textContent=rewardMessage(x);});
    ad.onclick=()=>run(async()=>{
      const sdk=await loadAds(),block=d.rewardBlock,controller=sdk.init({blockId:block});
      if(!active())return;
      const started=await api('/api/mini/daily/ad/start');result.textContent='Watch the ad to receive your reward.';
      if(!active())return;
      try{await controller.show();}catch(e){if(active())result.textContent='Ad closed or unavailable. Checking for server confirmation.';return;}
      if(active())result.textContent='Waiting for reward confirmation…';
      for(let i=0;i<12&&active();i++){
        const x=await status();
        if(x.lastReward?.claimId===started.claimId){
          await animate(x.lastReward.amount,adValues);
          if(active()){setBalance(x.balance);result.textContent=rewardMessage(x.lastReward);}return;
        }
        await new Promise(resolve=>setTimeout(resolve,1500));
      }
      if(active())result.textContent='Confirmation pending. Checking automatically.';
    });
    refresh.onclick=()=>run(async()=>{await status();if(active())result.textContent=d.pending?'Waiting for AdsGram confirmation.':d.lastReward?'Latest ad reward: +'+Number(d.lastReward.amount).toLocaleString()+' Bal':'Rewards updated.';});
    busy=true;
    try{await status();if(active())result.textContent=d.pending?'Waiting for AdsGram confirmation.':d.cooldown&&d.lastReward?rewardMessage(d.lastReward):'Choose your daily reward.';}
    catch(e){if(active())result.textContent=e.message;}
    finally{busy=false;render();schedule();}
  }
  window.bikaShowBalanceNotice = function(){
    if(document.getElementById('bikaLowBalanceNotice'))return;
    const panel=document.createElement('div');
    panel.id='bikaLowBalanceNotice';
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-label','Insufficient balance');
    const copies={
      my:['လက်ကျန်ငွေမလုံလောက်ပါ။','App ထဲမှာ နေ့စဉ်လက်ဆောင်ရယူပါ။','Ads ကြည့်ပြီး တစ်ရက် 300K Bal အထိ ရနိုင်ပါတယ်။','🎁 Daily Bonus','ပိတ်မယ်'],
      en:['Insufficient balance.','Claim your daily gift in the app.','Watch ads to earn up to 300K Bal per day.','🎁 Daily Bonus','Close']
    };
    const copy=copies[currentLocale]||copies.en;
    const card=document.createElement('section');
    card.className='bnp-card';
    const title=document.createElement('h3');title.textContent=copy[0];card.append(title);
    for(const line of copy.slice(1,3)){const p=document.createElement('p');p.textContent=line;card.append(p);}
    const open=document.createElement('button');open.className='bnp-action';open.textContent=copy[3];open.onclick=()=>{panel.remove();daily();};
    const close=document.createElement('button');close.className='bnp-action secondary';close.textContent=copy[4];close.onclick=()=>panel.remove();
    card.append(open,close);panel.append(card);document.body.append(panel);
  };
  function setupWeeklyPass() {
    const button = document.getElementById('weeklyAction');
    const label = document.getElementById('weeklyStatus');
    const track = document.getElementById('weeklyTrack');
    const marks = { claimed: '✓', today: '✦', missed: '×', upcoming: '◇' };
    const cells = Array.from({ length: 7 }, (_, index) => {
      const cell = document.createElement('li');
      const caption = document.createElement('small');
      caption.textContent = 'Day ' + (index + 1);
      cell.append(document.createElement('b'), caption);
      track.append(cell);
      return cell;
    });
    function renderTrack(week = []) {
      cells.forEach((cell, index) => {
        const value = week[index] || 'upcoming';
        cell.dataset.state = value;
        cell.firstChild.textContent = marks[value];
        cell.setAttribute('aria-label', 'Day ' + (index + 1) + ', ' + value);
      });
    }
    renderTrack();
    let state, timer, busy = false, pending = false;
    async function refresh() {
      clearTimeout(timer);
      state = await api('/api/mini/weekly/status');
      renderTrack(state.week);
      if (state.active) pending = false;
      label.textContent = state.active ? 'Day ' + state.day + ' · ' + state.daysLeft + ' days left'
        : pending ? 'Waiting for payment confirmation' : state.enabled ? '' : 'Checkout unavailable';
      button.textContent = state.active ? (state.claimed ? 'Claimed today ✓' : 'Claim 600,000 Bal')
        : pending ? 'Check payment' : 'Buy · 30 Stars';
      button.disabled = state.active ? state.claimed : (!state.enabled && !pending);
      timer = setTimeout(sync, Math.max(1000, state.nextReset - Date.now() + 200));
    }
    function failed(error) {
      state = null;
      button.disabled = false;
      button.textContent = 'Check status';
      label.textContent = error.message;
    }
    async function sync() {
      if (busy) return;
      busy = true;
      button.disabled = true;
      try { await refresh(); } catch (error) { failed(error); } finally { busy = false; }
    }
    button.onclick = async () => {
      if (busy) return;
      busy = true;
      button.disabled = true;
      try {
        if (state?.active && !state.claimed) {
          const reward = await api('/api/mini/weekly/claim');
          if (reward.credited) setBalance(reward.balance);
        } else if (state?.enabled && !pending && !state.active) {
          if (!tg?.openInvoice) throw new Error('Open in Telegram to pay with Stars.');
          const invoice = await api('/api/mini/weekly/invoice');
          const result = await new Promise(resolve => tg.openInvoice(invoice.url, resolve));
          pending = result === 'paid' || result === 'pending';
        }
        await refresh();
      } catch (error) { failed(error); } finally { busy = false; }
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
    sync();
  }
  function boot() {
    // Share one timer across startup and ad preparation, starting after Telegram is ready.
    splashMinimum = new Promise(resolve => setTimeout(resolve, MIN_SPLASH_MS));
    const pages = {
      games,
      wallet,
      topup,
      daily,
      transfer,
      history,
      profile,
      referral: () => toast('Referral is managed from the BIKA bot.'),
      settings,
      telegram: () => {
        if (!config?.botUsername) return toast('Telegram bot link is unavailable.');
        const url = 'https://t.me/' + encodeURIComponent(config.botUsername);
        if (tg?.openTelegramLink) tg.openTelegramLink(url);
        else window.open(url, '_blank', 'noopener');
      }
    };
    document.querySelectorAll('[data-nav]').forEach((button) => {
      button.addEventListener('click', () => {
        const name = button.dataset.nav;
        const tab = name === 'transfer' ? 'wallet' : name;
        document.querySelectorAll('.nav-tabs [data-b]').forEach(el => el.classList.toggle('active', el.dataset.b === tab));
        pages[name]?.();
      });
    });
    document.querySelector('.nav-tabs [data-b="home"]')?.addEventListener('click', closePage);
    const search = document.getElementById('globalGameSearch');
    search?.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); games(search.value); } });
    search?.addEventListener('search', () => { if (!search.value.trim()) { closePage(); window.openPanel?.('home'); } });
    top();
    music().catch(() => {});
    if (initData) {
      setupWeeklyPass();
      const start = getStartParam();
      if (start.startsWith('pay_')) transfer(start.slice(4));
      else if (start === 'pay') transfer();
      else if (start === 'daily') daily();
      if (start === 'pay' || start.startsWith('pay_')) {
        entryAd('pay').catch(() => {}).finally(finishSplash);
        return;
      }
    }
    finishSplash();
    if (initData) {
      const start = getStartParam();
      if (!start) entryAd('home').catch(()=>{});
      else if(start==='daily') entryAd('daily').catch(()=>{});
    }
  }
  const script = document.createElement('script');
  script.src = CORE;
  script.onload = boot;
  script.onerror = () => {
    const notice = document.getElementById('notTelegram');
    if (notice) {
      notice.textContent = 'Unable to load the Mini App. Please reopen it.';
      notice.classList.remove('hidden');
    }
    finishSplash();
  };
  document.head.appendChild(script);
  const miniObserver=new MutationObserver(records=>{if(!window.bikaSetLocale||currentLocale==='en')return;for(const record of records){for(const node of record.addedNodes){if(node.nodeType===Node.TEXT_NODE){const parent=node.parentElement;if(parent&&!/^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(parent.tagName))applyStaticMiniTranslations(parent)}else if(node.nodeType===Node.ELEMENT_NODE)applyStaticMiniTranslations(node)}}});miniObserver.observe(document.body,{childList:true,subtree:true})
})();
