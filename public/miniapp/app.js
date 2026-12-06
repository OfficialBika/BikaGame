(() => {
  const tg = window.Telegram?.WebApp,
    initData = tg?.initData || '',
    CORE = '/miniapp/app-core.js?v=20261206',
    esc = (v) =>
      String(v ?? '').replace(/[&<>\"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' })[m]),
    usr = () => tg?.initDataUnsafe?.user || {},
    api = (path, body) => window.api(path, body);
  function finishSplash() {
    const splash = document.getElementById('bikaSplash');
    if (!splash || splash.classList.contains('is-leaving')) return;
    document.body.classList.add('bika-app-ready');
    setTimeout(() => {
      splash.classList.add('is-leaving');
      document.body.classList.remove('bika-splash-lock');
      setTimeout(() => splash.remove(), 520);
    }, 480);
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
    return p;
  }
  function closePage() {
    let p = document.getElementById('bikaNavPage');
    if (!p) return;
    p.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(() => {
      if (!p.classList.contains('open')) p.style.display = 'none';
    }, 260);
  }
  function openPage(title, html) {
    let p = page();
    p.style.display = 'block';
    p.querySelector('#bnpTitle').textContent = title;
    p.querySelector('#bnpContent').innerHTML = html;
    p.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.dispatchEvent(new Event('bika:page'));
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
      '<div class="bnp-kicker">BIKA PAY</div><h2 class="bnp-heading">Send Balance</h2><section class="bnp-card wallet-card"><div class="wallet-label">YOUR AVAILABLE BALANCE</div><div class="bnp-balance" id="transferBalance">Loading…</div><div class="transfer-balance-hint">Available to transfer from your wallet</div><label class="wallet-label transfer-recipient-label">RECIPIENT WALLET ID</label><input id="transferWallet" class="wallet-input" autocomplete="off" autocapitalize="characters" placeholder="Bika527286282bdkqx" value="' +
        esc(prefill) +
        '"><div id="recipientPreview" class="recipient-preview"></div><label class="wallet-label transfer-amount-label">AMOUNT</label><input id="transferAmount" class="wallet-input" inputmode="numeric" type="number" min="1" step="1" placeholder="Enter amount"><div class="transfer-actions"><button class="bnp-action secondary" id="transferCancel">CANCEL</button><button class="bnp-action" id="transferConfirm">CONFIRM TRANSFER</button></div><div id="transferStatus" class="wallet-status"></div></section>'
    );
    const wid = document.getElementById('transferWallet'),
      preview = document.getElementById('recipientPreview'),
      amount = document.getElementById('transferAmount'),
      status = document.getElementById('transferStatus'),
      balanceEl = document.getElementById('transferBalance');
    let target = null,
      timer = null,
      currentBalance = null;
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
    document.getElementById('transferCancel').onclick = closePage;
    document.getElementById('transferConfirm').onclick = async () => {
      const value = wid.value.trim().toUpperCase(),
        amt = Number(amount.value);
      if (!target || String(target.walletId || '').toUpperCase() !== value)
        return (status.textContent = 'Valid recipient Wallet ID ကိုရွေးပါ။');
      if (!Number.isSafeInteger(amt) || amt <= 0) return (status.textContent = 'Transfer amount ထည့်ပါ။');
      if (currentBalance !== null && amt > currentBalance) return (status.textContent = 'Balance မလုံလောက်ပါ။');
      const btn = document.getElementById('transferConfirm');
      btn.disabled = true;
      status.textContent = 'Processing transfer…';
      try {
        const d = await api('/api/mini/wallet/transfer', { walletId: target.walletId, amount: amt });
        currentBalance = Number(d.senderBalance ?? currentBalance - amt);
        balanceEl.textContent = currentBalance.toLocaleString();
        status.textContent = 'Transfer successful ✓';
        toast(`${amt.toLocaleString()} balance ကို ပို့ပြီးပါပြီ။`);
        setTimeout(() => {
          if (status.isConnected && document.getElementById('bikaNavPage')?.classList.contains('open')) wallet();
        }, 700);
      } catch (e) {
        status.textContent = e.message;
        btn.disabled = false;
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
  async function wallet() {
    openPage(
      'Wallet',
      '<div class="bnp-kicker">BIKA FINANCE</div><h2 class="bnp-heading">Your Wallet</h2><section class="bnp-card wallet-card"><div class="wallet-label">AVAILABLE BALANCE</div><div class="bnp-balance" id="walletBalance">Loading…</div><div class="wallet-id-row"><div><span class="wallet-label">WALLET ID</span><b id="walletIdValue">••••••••••</b></div><button id="walletEye" class="wallet-eye" aria-label="Reveal wallet id">◉</button></div><div class="bnp-actions"><button class="bnp-action" id="walletTopup" disabled>TOP UP UNAVAILABLE</button><button class="bnp-action secondary" id="walletTransfer">TRANSFER BALANCE</button></div></section><div class="bnp-stat-grid"><div class="bnp-stat"><span>ACCOUNT</span><b>Telegram Wallet</b></div><div class="bnp-stat"><span>STATUS</span><b>Active</b></div><div class="bnp-stat"><span>SECURITY</span><b>Protected</b></div></div>'
    );
    const balanceEl = document.getElementById('walletBalance'),
      idEl = document.getElementById('walletIdValue'),
      eye = document.getElementById('walletEye');
    document.getElementById('walletTransfer').onclick = () => transfer();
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
        esc(document.getElementById('balanceText')?.textContent || '—') +
        '</b></div></div>'
    );
  }
  function games() {
    openPage(
      'Games',
      '<div class="bnp-kicker">BIKA GAME LIBRARY</div><h2 class="bnp-heading">Choose a Game</h2><div class="games-page-grid"><div class="games-page-card"><strong>🚀 Rocket Crash</strong><span>Live multiplayer rounds</span><button data-game="crash">OPEN GAME</button></div><div class="games-page-card"><strong>🎰 Premium Slot</strong><span>Lucky reels and jackpot</span><button data-game="slot">OPEN GAME</button></div><div class="games-page-card"><strong>🃏 Web Blackjack</strong><span>Premium table experience</span><button data-game="blackjack">OPEN GAME</button></div><div class="games-page-card"><strong>🎴 Shan Koe Mee</strong><span>Professional card table</span><button data-game="shan">OPEN GAME</button></div><div class="games-page-card"><strong>🟡 Plinko</strong><span>Drop and multiply</span><button data-game="plinko">OPEN GAME</button></div><div class="games-page-card"><strong>🎡 Lucky Wheel</strong><span>Spin for daily rewards</span><button data-game="wheel">OPEN GAME</button></div><div class="games-page-card"><strong>💣 Web Mines</strong><span>Open gems and cash out safely</span><button data-game="mines">OPEN GAME</button></div></div>'
    );
    document.querySelectorAll('#bikaNavPage [data-game]').forEach(
      (b) =>
        (b.onclick = () => {
          let g = b.dataset.game;
          closePage();
          setTimeout(() => window.openPanel?.(g), 220);
        })
    );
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
    const response = await fetch('/api/mini/background-music', { headers });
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
        loading = fetch(track.url, { headers })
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
  function renderHomeLive(status) {
    const round = status && (status.round || status.lastRound);
    if (status && status.onlineCount != null) setText('homeOnlineCount', fmt(status.onlineCount));
    if (!round) {
      setText('homeRoundState', 'NO LIVE ROUND');
      setText('homeRoundNo', '—');
      setHTML('homeLivePlayers', '<div><span>No active round</span><strong>—</strong><em>WAIT</em></div>');
      setHTML('homeLiveAvatars', '<i>—</i><i>—</i><i>—</i><b>No live players</b>');
      setText('homeRocketPlayers', 'No active round');
      return;
    }
    setText('homeRoundState', String(round.state || 'idle').toUpperCase());
    setText('homeRoundNo', round.no ? '#' + round.no : '—');
    const players = Array.isArray(round.players) ? round.players : [];
    setHTML(
      'homeLivePlayers',
      players.length
        ? players
            .slice(0, 4)
            .map(function (p) {
              const value = p.cashedOut ? '+' + fmt(p.payout || 0) : fmt(p.bet || 0);
              return (
                '<div><span>' +
                esc(p.name || 'Player') +
                '</span><strong>' +
                value +
                ' ' +
                esc(coin()) +
                '</strong><em>' +
                (p.cashedOut ? 'PAID' : 'BET') +
                '</em></div>'
              );
            })
            .join('')
        : '<div><span>No players yet</span><strong>—</strong><em>LIVE</em></div>'
    );
    setHTML(
      'homeLiveAvatars',
      players
        .slice(0, 4)
        .map(function (p) {
          return (
            '<i>' +
            esc(
              String(p.name || 'P')
                .slice(0, 1)
                .toUpperCase()
            ) +
            '</i>'
          );
        })
        .join('') +
        '<b>' +
        fmt(status.onlineCount || players.length) +
        ' online</b>'
    );
    setText('homeRocketPlayers', fmt(round.playerCount || players.length) + ' live players');
  }
  async function refreshHomeDashboard() {
    if (!initData) return;
    const results = await Promise.allSettled([
      api('/api/mini/me'),
      api('/api/mini/history', { game: 'all', limit: 8 }),
      api('/api/mini/wheel/daily-status')
    ]);
    const me = results[0],
      hist = results[1],
      daily = results[2];
    if (me.status === 'fulfilled') {
      const u = me.value.user || {};
      if (u.balance != null) {
        setBalance(u.balance);
        setText('balanceText', fmt(u.balance) + ' ' + coin());
      }
      setText('playerTier', u.isVip ? 'VIP MEMBER' : 'PLAYER');
    }
    if (hist.status === 'fulfilled') {
      const items = Array.isArray(hist.value.items) ? hist.value.items : [];
      setHTML(
        'homeRecentResults',
        items
          .slice(0, 5)
          .map(function (x, i) {
            const net = Number(x.net || 0);
            return (
              '<div><b>' +
              (i + 1) +
              '</b><i>' +
              (net > 0 ? '✓' : net < 0 ? '−' : '•') +
              '</i><span>' +
              esc(x.label || x.outcome || x.game || 'Game') +
              '</span><strong>' +
              (net >= 0 ? '+' : '') +
              fmt(net) +
              ' ' +
              esc(coin()) +
              '</strong></div>'
            );
          })
          .join('') || '<div><b>—</b><i>◷</i><span>No game history yet</span><strong>—</strong></div>'
      );
      setHTML(
        'homeActivityList',
        items
          .slice(0, 3)
          .map(function (x) {
            const net = Number(x.net || 0);
            const icon =
              x.game === 'crash'
                ? '🚀'
                : x.game === 'slot'
                  ? '🎰'
                  : x.game === 'wheel'
                    ? '🎡'
                    : x.game === 'blackjack'
                      ? '🃏'
                      : x.game === 'shan'
                        ? '🎴'
                        : '✦';
            return (
              '<div class="activity-row"><i>' +
              icon +
              '</i><span><b>' +
              esc(x.label || x.outcome || x.game || 'Game') +
              '</b><small>' +
              esc(x.title || x.game || 'Game') +
              '</small></span><strong>' +
              (net >= 0 ? '+' : '') +
              fmt(net) +
              ' ' +
              esc(coin()) +
              '</strong><em>' +
              esc(x.roundNo ? '#' + x.roundNo : '—') +
              '</em></div>'
            );
          })
          .join('') ||
          '<div class="activity-row"><i>◷</i><span><b>No history yet</b><small>Your recent games will appear here.</small></span><strong>—</strong><em>—</em></div>'
      );
    }
    if (daily.status === 'fulfilled') {
      const d = daily.value || {};
      setText('homeDailyStatus', d.available ? 'AVAILABLE' : 'CLAIMED');
      setText('sidebarDailyStatus', d.available ? 'AVAILABLE' : 'CLAIMED');
      setText('homeDailyReward', fmt(d.baseReward || 0) + ' ' + coin());
      setText('homeDailyDate', d.dateKey || '—');
      setText(
        'homeDailyInfo',
        d.available
          ? 'Free daily spin is available.'
          : d.last && d.last.label
            ? 'Claimed: ' + d.last.label
            : 'Free spin already claimed today.'
      );
      setText('homeWheelStatus', d.available ? 'Free spin available' : 'Claimed today');
      const btn = document.getElementById('homeDailyBtn');
      if (btn) btn.textContent = d.available ? 'OPEN FREE SPIN' : 'VIEW WHEEL';
    }
  }
  function boot() {
    const pages = {
      games,
      wallet,
      transfer,
      history,
      profile,
      referral: () => toast('Referral is managed from the BIKA bot.'),
      settings: () => toast('Settings are not exposed in the Mini App yet.'),
      telegram: () => {
        if (!config?.botUsername) return toast('Telegram bot link is unavailable.');
        const url = 'https://t.me/' + encodeURIComponent(config.botUsername);
        if (tg?.openTelegramLink) tg.openTelegramLink(url);
        else window.open(url, '_blank', 'noopener');
      }
    };
    document.querySelectorAll('[data-nav]').forEach((button) => {
      button.addEventListener('click', () => pages[button.dataset.nav]?.());
    });
    const search = document.getElementById('gameSearch');
    search?.addEventListener('input', () => {
      if (!document.getElementById('home').classList.contains('active')) openPanel('home');
      const query = search.value.trim().toLowerCase();
      const tiles = [...document.querySelectorAll('#gameLibrary .game-tile')];
      for (const tile of tiles) {
        const matches = tile.querySelector('h3').textContent.toLowerCase().includes(query);
        tile.classList.toggle('hidden', !matches);
      }
      document.getElementById('noGameMatches').classList.toggle(
        'hidden',
        tiles.some((tile) => !tile.classList.contains('hidden'))
      );
    });
    top();
    if (!initData) {
      setText('homeRoundState', 'Open in Telegram');
      setText('homeDailyInfo', 'Sign in to check your daily spin.');
      setText('homeLivePlayers', 'Sign in to see the current round.');
      setText('homeRecentResults', 'Sign in to see your results.');
      setText('homeActivityList', 'Sign in to see your activity.');
    }
    music().catch(() => {});
    if (initData) {
      document.addEventListener('bika:home', refreshHomeDashboard);
      document.addEventListener('bika:round', (event) => renderHomeLive(event.detail));
      appReady.then(refreshHomeDashboard).catch(() => {});
      const start = getStartParam();
      if (start.startsWith('pay_')) transfer(start.slice(4));
      else if (start === 'pay') transfer();
    }
    finishSplash();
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
})();
