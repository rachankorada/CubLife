// CubLife screens, animations and input (GDD sections 2, 3, 14).
(function (root) {
  'use strict';
  const E = root.CubEngine;
  const Store = root.CubStore;
  const C = E.C;
  const app = document.getElementById('app');
  const reduceMotion = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const S = {
    screen: 'title',
    g: Store.loadGame(),
    howto: 0,
    quiz: null,
    shown: null,       // stats currently on screen (for count-up animation)
    lbFilter: '',
    lbHighlight: null,
    lbTab: 'everyone',   // 'everyone' (shared board) or 'mine' (personal board)
    shared: null,        // { key, status: 'loading' | 'ok' | 'error', data }
    menuOpen: false,
    tip: null,
    reel: null,
    budget: null,
    learnMore: false,
    timer: null,
    afterReport: null
  };

  // ---------- Helpers ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => (n < 0 ? '-' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
  const signed = (n, isMoney) => (n > 0 ? '+' : n < 0 ? '-' : '') + (isMoney ? '$' + Math.round(Math.abs(n)).toLocaleString('en-US') : Math.abs(Math.round(n)));
  const careerTitle = (id) => (C.careers.find((c) => c.id === id) || {}).title || id;
  function clearTimer() { if (S.timer) { clearTimeout(S.timer); S.timer = null; } }
  function later(ms, fn) { clearTimer(); S.timer = setTimeout(() => { S.timer = null; fn(); }, ms); }

  // ---------- Sound (off by default) ----------
  let actx = null;
  function sound(kind) {
    if (!Store.settings().sound) return;
    try {
      actx = actx || new (root.AudioContext || root.webkitAudioContext)();
      const o = actx.createOscillator(), gn = actx.createGain();
      const f = { coin: [880, 1320], card: [330, 220], good: [660, 990], bad: [220, 160] }[kind] || [440, 440];
      o.frequency.setValueAtTime(f[0], actx.currentTime);
      o.frequency.exponentialRampToValueAtTime(f[1], actx.currentTime + 0.12);
      gn.gain.setValueAtTime(0.08, actx.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.2);
      o.connect(gn).connect(actx.destination);
      o.start(); o.stop(actx.currentTime + 0.22);
    } catch (e) { /* no audio */ }
  }

  // ---------- Logo (placeholder circle mark: swap in the official Radicubs Finance artwork) ----------
  function mark(size) {
    return `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Radicubs Finance">
      <circle cx="32" cy="32" r="29" fill="none" stroke="var(--green)" stroke-width="5"/>
      <path d="M14 34 L21 31 L28 46 L38 16 L50 16" fill="none" stroke="var(--green)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="44" cy="38" r="8" fill="var(--gold)"/><text x="44" y="42" text-anchor="middle" font-size="11" font-family="Space Mono, monospace" font-weight="700" fill="#101215">$</text>
    </svg>`;
  }
  function fullLogo() {
    return `<div class="full-logo">${mark(88)}<div><div class="wordmark">CubLife</div><div class="byline">by Radicubs Finance</div></div></div>`;
  }

  // ---------- Rendering ----------
  function render() {
    clearTimer();
    let html = '';
    switch (S.screen) {
      case 'title': html = titleScreen(); break;
      case 'howto': html = howtoScreen(); break;
      case 'nickname': html = nicknameScreen(); break;
      case 'quiz': html = quizScreen(); break;
      case 'quizResults': html = quizResultsScreen(); break;
      case 'game': html = gameScreen(); break;
      case 'leaderboard': html = leaderboardScreen(); break;
    }
    app.innerHTML = html;
    afterRender();
    if (Store.isTest()) testPanel();
  }

  function afterRender() {
    const focus = app.querySelector('[autofocus]');
    if (focus) focus.focus({ preventScroll: true }); // embedded on the website: don't scroll the outer page
    if (S.screen === 'game') gameAfterRender();
    if (S.screen === 'nickname') bindNickname();
    if (S.screen === 'leaderboard' && S.lbHighlight) {
      const row = app.querySelector('.lb-row.me');
      if (row && !reduceMotion()) row.classList.add('slide-in');
    }
  }

  // ---------- Title ----------
  function titleScreen() {
    const p = Store.player();
    const g = S.g;
    const resume = g && !g.done && g.housingId;
    return `<main class="screen center title-screen">
      ${fullLogo()}
      <p class="tagline">Live a year. Learn for life.</p>
      <div class="stack">
        <button class="btn primary big" data-a="play">${resume ? `Continue: Month ${g.month} of 12` : 'Play'}</button>
        ${resume ? '<button class="btn ghost" data-a="newGame">Start a new game</button>' : ''}
        <button class="btn" data-a="howto">How to Play</button>
        <button class="btn" data-a="leaderboard">Leaderboard</button>
        ${p.quizAfter ? '<button class="btn ghost" data-a="retake">Retake Money IQ</button>' : ''}
      </div>
      ${p.nickname ? `<p class="muted small">Playing as <b>${esc(p.nickname)}</b> · <button class="link" data-a="changeName">Change</button></p>` : ''}
      <button class="link small" data-a="sound">${Store.settings().sound ? 'Sound: on' : 'Sound: off'}</button>
    </main>`;
  }

  // ---------- How to Play ----------
  const HOWTO = [
    { h: 'The goal', b: 'Live one year as a young adult. Earn, spend, save, borrow, protect and invest, then finish with a Life Score from 0 to 1,000 on the leaderboard. Every career can win: your score is measured against your own starting point.' },
    { h: 'The monthly loop', b: 'Each month: a quick lesson, your paycheck, your fixed bills, then you split what is left between savings, fun money, extra debt payments and (from month 8) investing. Then life happens: an event card with 2 or 3 choices.' },
    { h: 'The stats', b: 'Cash, Savings, Debt, Credit Score, Investments and Wellbeing. Tap any stat during the game to see what it means. If you run out of cash, the game dips into savings, then your credit card, and a maxed card means a missed payment.' },
    { h: 'The score', b: 'Life Score = net worth growth (400) + credit score (250) + average Wellbeing (150) + smart decisions (200). Fun matters too: spending too little of what is left after bills on fun lowers your Wellbeing.' }
  ];
  function howtoScreen() {
    const i = S.howto;
    const p = HOWTO[i];
    return `<main class="screen center">
      <div class="panel howto" data-swipe="howto">
        <div class="eyebrow">How to Play · ${i + 1} of ${HOWTO.length}</div>
        <h2>${p.h}</h2>
        <p>${p.b}</p>
        ${i === HOWTO.length - 1 ? '<p class="muted small">Your nickname, score and choices are saved anonymously to improve CubLife.</p>' : ''}
        <div class="dots">${HOWTO.map((_, k) => `<span class="dot ${k === i ? 'on' : ''}"></span>`).join('')}</div>
      </div>
      <div class="row">
        <button class="btn" data-a="howPrev" ${i === 0 ? 'disabled' : ''} aria-label="Previous panel">Back</button>
        ${i < HOWTO.length - 1 ? '<button class="btn primary" data-a="howNext" autofocus>Next</button>' : '<button class="btn primary" data-a="howDone" autofocus>Got it</button>'}
      </div>
    </main>`;
  }

  // ---------- Nickname ----------
  function nicknameScreen() {
    const p = Store.player();
    return `<main class="screen center">
      <div class="panel">
        <h2>Pick a nickname</h2>
        <p class="muted">It shows on the leaderboard. Don't use your real name.</p>
        <label class="sr" for="nick">Nickname</label>
        <input id="nick" class="input" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(p.nickname || '')}" placeholder="money_maven_22" autofocus>
        <p class="small muted">3 to 16 characters: letters, numbers and underscores.</p>
        <p id="nickMsg" class="small" aria-live="polite"></p>
      </div>
      <button class="btn primary big" data-a="saveNick" id="nickGo" disabled>Start</button>
    </main>`;
  }
  function bindNickname() {
    const inp = document.getElementById('nick');
    const msg = document.getElementById('nickMsg');
    const go = document.getElementById('nickGo');
    const check = () => {
      const v = inp.value.trim();
      if (!v) { msg.textContent = ''; go.disabled = true; return; }
      const r = Store.checkNickname(v);
      msg.textContent = r.msg;
      msg.className = 'small ' + (r.ok ? 'good' : 'bad');
      go.disabled = !r.ok;
    };
    inp.addEventListener('input', check);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); });
    check();
  }

  // ---------- Money IQ quiz ----------
  function shuffled(arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Each player gets the three versions in a random order: before-quiz, after-quiz, retakes.
  function quizVersionFor(kind) {
    const p = Store.player();
    if (!p.quizVersions) { p.quizVersions = shuffled(C.quiz.ids, Math.random); Store.savePlayer(p); }
    return p.quizVersions[kind === 'before' ? 0 : kind === 'after' ? 1 : 2];
  }
  const quizQuestions = (version) => C.quiz.versions[version];
  // Older saves have no version (they used version A) and no per-question results.
  function quizCorrect(entry) {
    if (!entry) return null;
    if (entry.correct) return entry.correct;
    const out = {};
    for (const q of quizQuestions(entry.version || 'A')) out[q.n] = entry.answers[q.n] === q.a;
    return out;
  }
  function startQuiz(kind, next) {
    const rnd = Math.random;
    const version = quizVersionFor(kind);
    const qs = quizQuestions(version);
    const order = shuffled(qs.map((q) => q.n), rnd);
    const answerOrder = {};
    for (const q of qs) answerOrder[q.n] = shuffled([0, 1, 2, 3], rnd);
    S.quiz = { kind, version, order, answerOrder, i: 0, answers: {}, next };
    S.screen = 'quiz';
    render();
  }
  function quizScreen() {
    const z = S.quiz;
    const q = quizQuestions(z.version).find((x) => x.n === z.order[z.i]);
    const sel = z.answers[q.n];
    const title = z.kind === 'before' ? 'Money IQ: before you play' : z.kind === 'after' ? 'Money IQ: after your year' : 'Money IQ retake';
    return `<main class="screen">
      <div class="eyebrow center-text">${title} · ${z.i + 1} of ${z.order.length}</div>
      <div class="progress"><span style="width:${(z.i / z.order.length) * 100}%"></span></div>
      <div class="panel">
        <h2 class="q">${esc(q.q)}</h2>
        <div class="stack" role="radiogroup" aria-label="Answers">
          ${z.answerOrder[q.n].map((ci) => `<button class="btn choice ${sel === ci ? 'selected' : ''}" role="radio" aria-checked="${sel === ci}" data-a="quizPick" data-c="${ci}">${esc(q.c[ci])}</button>`).join('')}
        </div>
        ${z.kind === 'before' && z.i === 0 ? '<p class="small muted">No score yet. Just answer what you think. You\'ll see how you did after your first year.</p>' : ''}
      </div>
      <div class="bottom-bar"><button class="btn primary big" data-a="quizNext" ${sel === undefined ? 'disabled' : ''}>${z.i === z.order.length - 1 ? 'Finish' : 'Next'}</button></div>
    </main>`;
  }
  function finishQuiz() {
    const z = S.quiz;
    const p = Store.player();
    const res = E.quizScore(z.version, z.answers);
    Store.recordQuiz(p, z.kind, z.version, z.answers, res);
    const entry = { version: z.version, score: res.score, answers: z.answers, correct: res.correct, at: new Date().toISOString() };
    if (z.kind === 'before') p.quizBefore = entry;
    else if (z.kind === 'after') p.quizAfter = entry;
    else p.quizRetake = entry;
    Store.savePlayer(p);
    if (z.kind === 'before') { z.next(); return; }
    S.screen = 'quizResults';
    render();
  }
  function quizResultsScreen() {
    const p = Store.player();
    const z = S.quiz;
    const now = z.kind === 'after' ? p.quizAfter : p.quizRetake;
    const prev = z.kind === 'after' ? p.quizBefore : p.quizAfter;
    const prevCorrect = quizCorrect(prev);
    const change = prev ? now.score - prev.score : null;
    return `<main class="screen">
      <h2 class="center-text">Your Money IQ</h2>
      <div class="iq-compare">
        <div class="iq"><div class="eyebrow">${z.kind === 'after' ? 'Before' : 'After first game'}</div><div class="big-num">${prev ? prev.score : '-'}</div></div>
        <div class="iq"><div class="eyebrow">${z.kind === 'after' ? 'After' : 'Retake'}</div><div class="big-num gold">${now.score}</div></div>
        <div class="iq"><div class="eyebrow">Change</div><div class="big-num ${change >= 0 ? 'good' : 'bad'}">${change === null ? '-' : (change >= 0 ? '+' : '') + change}</div></div>
      </div>
      ${prev ? '<p class="small muted center-text">Each quiz uses different questions on the same 10 skills. "Before" shows how you did on that skill last time.</p>' : ''}
      <ol class="review">
        ${quizQuestions(now.version).map((q) => {
          const a = now.answers[q.n];
          const ok = a === q.a;
          return `<li class="panel tight">
            <div class="small muted">${esc(q.topic)}</div>
            <div class="q-text">${esc(q.q)}</div>
            <div class="${ok ? 'good' : 'bad'}">${ok ? '✓' : '✗'} You said: ${esc(q.c[a])}${prevCorrect ? ` <span class="muted">(before: ${prevCorrect[q.n] ? '✓' : '✗'})</span>` : ''}</div>
            ${ok ? '' : `<div>Right answer: <b>${esc(q.c[q.a])}</b></div>`}
            <div class="small muted">${esc(q.why)}</div>
          </li>`;
        }).join('')}
      </ol>
      <div class="bottom-bar"><button class="btn primary big" data-a="${z.kind === 'after' ? 'toBoard' : 'home'}">${z.kind === 'after' ? 'See Leaderboard' : 'Home'}</button></div>
    </main>`;
  }

  // ---------- Game: shared layout ----------
  const STAT_INFO = {
    cash: ['Cash', 'Money in your checking account, ready to spend. Bills come out of here first.'],
    savings: ['Savings', 'Your high-yield savings account, earning 4% a year. Your emergency fund lives here.'],
    debt: ['Debt', 'Everything you owe: credit card, student loan, and any car or other loans.'],
    cs: ['Credit', 'Your credit score, 300 to 850. On-time payments and low card use raise it.'],
    investments: ['Invest', 'Money in index funds and retirement accounts. It moves with the market.'],
    wb: ['Wellbeing', 'How you feel, 0 to 100. Fun money and good events raise it; stress and no fun lower it.']
  };
  function statStrip(g) {
    const s = E.stats(g);
    const ref = g.monthStart || s;
    return `<div class="stats" role="list">${Object.keys(STAT_INFO).map((k) => {
      const d = s[k] - ref[k];
      const isMoney = k !== 'cs' && k !== 'wb';
      const goodUp = k !== 'debt';
      const arrow = Math.abs(d) < 0.5 ? '' : d > 0 ? '▲' : '▼';
      const cls = !arrow ? '' : (d > 0) === goodUp ? 'up' : 'down';
      return `<button class="stat ${cls}" role="listitem" data-a="statTip" data-k="${k}" aria-label="${STAT_INFO[k][0]}: ${isMoney ? money(s[k]) : s[k]}${arrow ? (d > 0 ? ', up' : ', down') + ' this month' : ''}">
        <span class="stat-label">${STAT_INFO[k][0]}</span>
        <span class="stat-val" data-stat="${k}">${isMoney ? money(s[k]) : s[k]}</span>
        <span class="arrow" aria-hidden="true">${arrow}</span>
      </button>`;
    }).join('')}</div>
    ${S.tip ? `<div class="tip" role="status">${esc(STAT_INFO[S.tip][1])}${S.tip === 'savings' && g.cd > 0 ? ` Includes a ${money(g.cd)} CD.` : ''}${S.tip === 'debt' ? debtBreakdown(g) : ''}</div>` : ''}`;
  }
  function debtBreakdown(g) {
    const parts = [['Card', g.card], ['Student loan', g.student], ['Car loan', g.car], ['Other loans', g.other]].filter((x) => x[1] > 0.5);
    return parts.length ? ' ' + parts.map((x) => `${x[0]} ${money(x[1])}`).join(' · ') : '';
  }
  function topBar(g) {
    const m = g.month || 0;
    return `<header class="topbar">
      <button class="icon-btn" data-a="noop" aria-label="CubLife by Radicubs Finance" tabindex="-1">${mark(32)}</button>
      <div class="month">
        <div class="month-label">${m ? `Month ${m} of 12` : 'Getting started'}</div>
        <div class="month-dots" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<span class="${i + 1 < m ? 'done' : i + 1 === m ? 'now' : ''}"></span>`).join('')}</div>
      </div>
      <button class="icon-btn" data-a="menu" aria-label="Menu" aria-expanded="${S.menuOpen}">☰</button>
      ${S.menuOpen ? `<div class="menu" role="menu">
        <button role="menuitem" data-a="menuHow">How to Play</button>
        <button role="menuitem" data-a="sound">${Store.settings().sound ? 'Sound: on' : 'Sound: off'}</button>
        <button role="menuitem" data-a="restart">Restart</button>
        <button role="menuitem" data-a="quit">Quit to title</button>
      </div>` : ''}
    </header>`;
  }

  function gameScreen() {
    const g = S.g;
    if (!g) { S.screen = 'title'; return titleScreen(); }
    const st = E.current(g);
    if (st.s === 'done') return reportScreen(g);
    const v = E.enter(g);
    Store.saveGame(g);
    const inSetup = st.s === 'career' || st.s === 'housing';
    const body = stepBody(g, st, v);
    return `<div class="game">
      ${topBar(g)}
      ${inSetup ? '' : statStrip(g)}
      <main class="card-area" id="cardArea">${body.html}</main>
      <div class="bottom-bar">${body.button || ''}</div>
    </div>`;
  }

  function stepBody(g, st, v) {
    switch (st.s) {
      case 'career': return careerStep(g, v);
      case 'housing': return housingStep(g, v);
      case 'chapter': return chapterStep(g, v);
      case 'lesson': return lessonStep(g, v);
      case 'burnout': return { html: `<div class="panel event-card bad-edge"><div class="eyebrow">Burnout</div><h2>You hit empty.</h2><p>${esc(v.text)}</p></div>`, button: cont('Continue') };
      case 'paycheck': return paycheckStep(g, v);
      case 'bills': return billsStep(g, v);
      case 'budget': return budgetStep(g, v);
      case 'event': return eventStep(g, v);
      case 'wrap': return wrapStep(g, v);
    }
    return { html: '' };
  }
  const cont = (label) => `<button class="btn primary big" data-a="next" autofocus>${label}</button>`;

  // ---------- Career draw ----------
  function careerStep(g, v) {
    const c = v.career;
    const spun = S.reel === g.gameId;
    const cards = C.careers.map((k) => `<div class="reel-item">${esc(k.title)}</div>`).join('');
    return {
      html: `<h2 class="center-text">Career draw</h2>
        <div class="reel ${spun ? 'stopped' : ''}" aria-hidden="true"><div class="reel-strip" id="reelStrip">${cards.repeat(4)}${`<div class="reel-item">${esc(c.title)}</div>`}</div></div>
        <div class="panel career-card ${spun ? 'show' : 'hidden'}" id="careerCard" aria-live="polite">
          <div class="eyebrow">Your career</div>
          <h2>${esc(c.title)}</h2>
          <p>${esc(c.desc)}</p>
          <dl class="facts">
            <div><dt>Gross pay</dt><dd>${money(v.gross)}/mo</dd></div>
            <div><dt>Take-home</dt><dd class="gold">${money(v.takeHome)}/mo</dd></div>
            <div><dt>Student debt</dt><dd class="${c.loan ? 'bad' : ''}">${money(c.loan)}</dd></div>
            <div><dt>Starting cash</dt><dd>${money(c.cash)}</dd></div>
          </dl>
          <p class="small muted">${c.hourly ? `$${c.hourly.toFixed(2)}/hr, ${c.hours} hrs/week` : `${money(c.salary)}/yr`} · ${esc(c.quirk)}</p>
          <p class="why"><b>Why this matters:</b> ${esc(c.why)}</p>
        </div>`,
      button: `<button class="btn primary big" data-a="next" id="careerGo" ${spun ? 'autofocus' : 'disabled'}>Continue</button>`
    };
  }
  function spinReel() {
    const g = S.g;
    const strip = document.getElementById('reelStrip');
    if (!strip || S.reel === g.gameId) return;
    const items = strip.children.length;
    const h = strip.children[0].getBoundingClientRect().height || 56;
    const done = () => {
      if (!document.body.contains(strip)) return; // player left the career screen mid-spin
      S.reel = g.gameId;
      sound('coin');
      document.getElementById('careerCard').classList.replace('hidden', 'show');
      const btn = document.getElementById('careerGo'); btn.disabled = false; btn.focus();
      strip.parentElement.classList.add('stopped');
    };
    if (reduceMotion()) { strip.style.transform = `translateY(-${(items - 1) * h}px)`; done(); return; }
    strip.style.transition = 'none';
    strip.style.transform = 'translateY(0)';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      strip.style.transition = 'transform 2s cubic-bezier(.15,.7,.2,1)';
      strip.style.transform = `translateY(-${(items - 1) * h}px)`;
    }));
    setTimeout(done, 2050);
  }

  // ---------- Housing ----------
  function housingStep(g, v) {
    return {
      html: `<h2 class="center-text">Where will you live?</h2>
        <p class="center-text muted">Rent is the biggest choice you'll make. Experts say keep it under 30% of gross pay.</p>
        <div class="housing">${v.options.map((o) => `
          <div class="panel house ${o.rentPct > 30 ? 'warn-edge' : ''}">
            <h3>${esc(o.title)}</h3>
            <div class="small muted">${esc(o.sub)}</div>
            <dl class="facts">
              <div><dt>Rent</dt><dd>${money(o.rent)}/mo</dd></div>
              <div><dt>Utilities</dt><dd>${money(o.utilities)}/mo</dd></div>
              <div><dt>Rent vs. pay</dt><dd class="${o.rentPct > 30 ? 'bad' : 'good'}">${o.rentPct}% of gross</dd></div>
              <div><dt>Wellbeing</dt><dd>${o.wb}, ${o.wbMonth > 0 ? '+' : ''}${o.wbMonth || '±0'}/mo</dd></div>
              <div><dt>Left to budget</dt><dd class="${o.leftover < 0 ? 'bad' : 'good'}">${money(o.leftover)}/mo</dd></div>
            </dl>
            ${o.rentPct > 30 ? `<p class="warn small">⚠ Over 30% of your pay.${o.leftover < 0 ? ' You will fall short every month and end up on your credit card.' : ''}</p>` : ''}
            <p class="small">${esc(o.blurb)}</p>
            <button class="btn primary" data-a="house" data-id="${o.id}">Choose</button>
          </div>`).join('')}
        </div>`,
      button: ''
    };
  }

  // ---------- Chapter and lesson ----------
  function chapterStep(g, v) {
    const c = v.chapter;
    return {
      html: `<div class="panel chapter-card"><div class="eyebrow">Chapter ${c.n} of 5</div><h1>${esc(c.name)}</h1>
        <div class="topic">${esc(c.topic)}</div><p>${esc(c.goal)}</p><p class="small muted">Months ${c.months[0]}${c.months.length > 1 ? ' to ' + c.months[c.months.length - 1] : ''}</p></div>`,
      button: cont('Continue')
    };
  }
  function lessonStep(g, v) {
    const l = v.lesson;
    const news = (v.news || []).map((n) => `<li class="${n.t}">${esc(n.text)}</li>`).join('');
    return {
      html: `${news ? `<div class="panel news"><div class="eyebrow">This month</div><ul class="notes">${news}</ul></div>` : ''}
        <div class="panel lesson"><div class="eyebrow">Lesson · Month ${g.month}</div><p class="lesson-text">${esc(l.text)}</p>
        ${S.learnMore ? l.more.map((p) => `<p class="small">${esc(p)}</p>`).join('') : '<button class="link" data-a="learnMore">Learn more</button>'}
        ${!S.learnMore && !news ? '<div class="autobar"><span></span></div>' : ''}</div>`,
      button: cont('Continue')
    };
  }

  // ---------- Paycheck ----------
  function paycheckStep(g, v) {
    const line = (label, amt, cls) => `<div class="stub-line ${cls || ''}"><span>${esc(label)}</span><span>${amt}</span></div>`;
    return {
      html: `<div class="panel stub" aria-label="Pay stub">
        <div class="eyebrow">Pay stub · Month ${v.month}${v.month === 1 ? ' (paid on day 15)' : ''}</div>
        ${line('Gross pay' + (v.overtime > 0 ? ' (incl. overtime)' : ''), money(v.gross), 'gross')}
        ${v.pretax ? line('401(k) contribution (pre-tax)', '-' + money(v.pretax), 'ded') : ''}
        ${line('Federal income tax' + (v.fedNote ? ' · ' + v.fedNote : ''), v.fed ? '-' + money(v.fed) : '$0', 'ded' + (v.fedNote ? ' warn' : ''))}
        ${line('Social Security (6.2%)', '-' + money(v.ss), 'ded')}
        ${line('Medicare (1.45%)', '-' + money(v.med), 'ded')}
        ${line('State income tax', '$0', 'ded muted')}
        ${line('Take-home pay', money(v.net), 'net')}
        ${v.extras.map((x) => line('+ ' + x.label, '+' + money(x.amount), 'extra')).join('')}
        ${v.fees.map((x) => line('- ' + x.label, '-' + money(x.amount), 'ded bad')).join('')}
        <div class="stub-total"><span>Deposited to Cash</span><span class="gold" id="deposit">${money(v.deposit)}</span></div>
        ${v.match ? `<p class="small good">Employer match: +${money(v.match)} to your 401(k).</p>` : ''}
        <p class="small muted">Texas has no state income tax.${v.month === 1 ? ' Your W-4 choice sets the federal tax line.' : ''}</p>
        <div class="coins" aria-hidden="true">${'<i></i>'.repeat(6)}</div>
      </div>`,
      button: cont('Continue')
    };
  }

  // ---------- Bills ----------
  function billsStep(g, v) {
    const label = { paid: '✓ Paid', savings: 'From savings', card: 'On card', late: 'Late', short: 'Skipped (no cash)' };
    return {
      html: `<div class="panel bills"><div class="eyebrow">Fixed bills · paid automatically</div>
        <ul class="bill-list">${v.lines.map((l, i) => `<li style="--i:${i}" class="${l.status}"><span>${esc(l.label)}</span><span>${money(l.amount)}</span><span class="status">${label[l.status] || ''}</span></li>`).join('')}</ul>
        <div class="stub-total"><span>Total</span><span>${money(v.total)}</span></div>
        ${v.notes.length ? `<ul class="notes">${v.notes.map((n) => `<li class="${n.t}">${esc(n.text)}</li>`).join('')}</ul>` : ''}
      </div>`,
      button: cont('Continue')
    };
  }

  // ---------- Budget ----------
  const SLIDERS = [
    { k: 'savings', label: 'Savings', sub: 'High-yield savings, 4%/yr' },
    { k: 'wants', label: 'Wants', sub: 'Fun money, raises Wellbeing' },
    { k: 'extra', label: 'Extra debt payment', sub: 'Highest interest first' },
    { k: 'invest', label: 'Investing', sub: 'Index fund' }
  ];
  function budgetState(g, v) {
    if (!S.budget || S.budget.key !== v.key) {
      const last = g.lastAlloc;
      let p = last ? SLIDERS.map((s) => Math.round(last[s.k])) : [50, 30, 20, 0];
      if (v.investLocked) { p[0] += p[3]; p[3] = 0; }
      if (!last && g.month >= E.R.investUnlockMonth) p = [40, 30, 10, 20];
      if (v.wantsCap !== null && p[1] > v.wantsCap) { p[0] += p[1] - v.wantsCap; p[1] = v.wantsCap; }
      const fix = 100 - p.reduce((a, b) => a + b, 0); p[0] += fix;
      S.budget = { key: v.key, p };
    }
    return S.budget;
  }
  function budgetStep(g, v) {
    const b = budgetState(g, v);
    if (v.leftover <= 0) {
      return {
        html: `<div class="panel"><div class="eyebrow">Budget</div><h2>Nothing left to budget</h2>
          <p>After bills, you have ${money(g.cash)} in Cash. The game keeps a ${money(v.buffer)} buffer, so there is no money to split this month.</p>
          <p class="warn small">No fun money this month: your Wellbeing will drop. Cheaper housing or fewer bills would free up room.</p></div>`,
        button: `<button class="btn primary big" data-a="confirmBudget" autofocus>Confirm Budget</button>`
      };
    }
    return {
      html: `<div class="panel budget">
        <div class="eyebrow">Budget · split what's left</div>
        <div class="leftover"><span>Left to budget</span><span class="gold">${money(v.leftover)}</span></div>
        <p class="small muted">Cash after bills, minus a ${money(v.buffer)} buffer kept in Cash.</p>
        ${SLIDERS.map((s, i) => {
          const locked = s.k === 'invest' && v.investLocked;
          const capped = s.k === 'wants' && v.wantsCap !== null;
          return `<div class="slider ${locked ? 'locked' : ''}">
            <label for="sl${i}"><span>${locked ? '🔒 ' : ''}${s.label}</span><span class="amt" id="amt${i}">${money(v.leftover * b.p[i] / 100)} · ${b.p[i]}%</span></label>
            <div class="small muted">${locked ? `Unlocks in month ${E.R.investUnlockMonth}` : capped ? `Capped at ${v.wantsCap}% (trip plan)` : s.sub}</div>
            <input type="range" id="sl${i}" min="0" max="${capped ? v.wantsCap : 100}" step="1" value="${b.p[i]}" data-i="${i}" ${locked ? 'disabled' : ''} aria-label="${s.label} percent">
          </div>`;
        }).join('')}
        <div class="meter" id="meter">${meterHtml(g, v, b)}</div>
      </div>`,
      button: `<button class="btn primary big" data-a="confirmBudget">Confirm Budget</button>`
    };
  }
  function meterHtml(g, v, b) {
    const amt = (i) => v.leftover * b.p[i] / 100;
    const m = E.meterFor(g, amt(1), amt(0) + amt(2) + amt(3));
    const bar = (label, val, target, key) => {
      const ok = Math.abs(val - target) <= 10;
      const red = key === 'wants' && val > 30;
      return `<div class="meter-row"><span class="meter-label">${label}</span>
        <span class="meter-track"><span class="meter-fill ${red ? 'red' : ok ? 'ok' : 'off'}" style="width:${Math.min(100, val)}%"></span><span class="meter-target" style="left:${target}%"></span></span>
        <span class="meter-val ${red ? 'bad' : ok ? 'good' : ''}">${val}% <small>/ ${target}</small></span></div>`;
    };
    return `<div class="eyebrow">50/30/20 check (whole paycheck) ${m.green ? '<span class="good">✓ on track</span>' : ''}</div>
      ${bar('Needs', m.needs, 50, 'needs')}${bar('Wants', m.wants, 30, 'wants')}${bar('Save + debt', m.sd, 20, 'sd')}`;
  }
  function bindBudget() {
    const g = S.g;
    const v = g.view;
    const b = S.budget;
    if (!b) return;
    const locked = (i) => (i === 3 && v.investLocked);
    const max = (i) => (i === 1 && v.wantsCap !== null ? v.wantsCap : 100);
    app.querySelectorAll('.slider input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.i);
        let target = Math.min(Number(inp.value), max(i));
        let delta = target - b.p[i];
        // Rebalance the other sliders one point at a time so the four always add to 100.
        let guard = 400;
        while (delta !== 0 && guard-- > 0) {
          const others = [0, 1, 2, 3].filter((j) => j !== i && !locked(j));
          let j;
          if (delta > 0) { j = others.filter((x) => b.p[x] > 0).sort((x, y) => b.p[y] - b.p[x])[0]; if (j === undefined) break; b.p[j]--; b.p[i]++; delta--; }
          else { j = others.filter((x) => b.p[x] < max(x)).sort((x, y) => b.p[x] - b.p[y])[0]; if (j === undefined) break; b.p[j]++; b.p[i]--; delta++; }
        }
        app.querySelectorAll('.slider input').forEach((x) => { x.value = b.p[Number(x.dataset.i)]; });
        b.p.forEach((pv, k) => { const el = document.getElementById('amt' + k); if (el) el.textContent = `${money(v.leftover * pv / 100)} · ${pv}%`; });
        document.getElementById('meter').innerHTML = meterHtml(g, v, b);
      });
    });
  }

  // ---------- Event ----------
  function eventStep(g, v) {
    const c = v.card;
    const r = v.result;
    const ch = C.lessons.chapters.find((x) => x.n === c.ch);
    const labels = { cash: 'Cash', savings: 'Savings', debt: 'Debt', cs: 'Credit score', investments: 'Investments', wb: 'Wellbeing' };
    const isMoney = (k) => k !== 'cs' && k !== 'wb';
    const goodUp = (k) => k !== 'debt';
    if (!r) {
      return {
        html: `<div class="flip"><div class="panel event-card">
          <div class="eyebrow">${c.quick ? 'Quick card' : 'Life event'} · ${esc(ch.name)}</div>
          <h2>${esc(c.title)}</h2>
          <div class="stack">${c.choices.map((x) => `<button class="btn choice" data-a="choose" data-k="${x.k}"><b>${x.k}</b> ${esc(x.t)}</button>`).join('')}</div>
        </div></div>`,
        button: '<span class="muted small">Pick a choice</span>'
      };
    }
    const chosen = c.choices.find((x) => x.k === g.log[g.log.length - 1].choice) || {};
    const diffs = Object.entries(r.diffs);
    return {
      html: `<div class="panel event-card ${r.best ? 'good-edge' : 'bad-edge'}">
        <div class="eyebrow">${esc(ch.name)} · You chose ${esc(chosen.k || '')}</div>
        <h3>${esc(chosen.t || '')}</h3>
        ${diffs.length ? `<ul class="diffs">${diffs.map(([k, d]) => `<li class="${(d > 0) === goodUp(k) ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${labels[k]} ${signed(d, isMoney(k))}</li>`).join('')}</ul>` : '<p class="muted small">No change to your stats right now.</p>'}
        ${r.notes.length ? `<ul class="notes">${r.notes.map((n) => `<li class="${n.t}">${esc(n.text)}</li>`).join('')}</ul>` : ''}
        <p class="why"><b>Why:</b> ${esc(r.why)}</p>
        ${r.spMax > 0 ? `<p class="small ${r.sp ? 'good' : 'muted'}">${r.sp ? `★ Smart choice: +${r.sp} smart points` : `The smart choice was worth ${r.spMax} smart points.`}</p>` : ''}
      </div>`,
      button: cont('Continue')
    };
  }

  // ---------- Month wrap-up ----------
  function wrapStep(g, v) {
    return {
      html: `<div class="panel wrap"><div class="eyebrow">Month ${g.month} wrap-up</div>
        <ul class="notes">${v.lines.map((l) => `<li class="${l.t}">${esc(l.text)}</li>`).join('')}</ul>
        <p class="small muted">Game saved.</p>
        <div class="autobar slow"><span></span></div></div>`,
      button: cont(g.month === 12 ? 'See your Year-End Report' : `On to month ${g.month + 1}`)
    };
  }

  function gameAfterRender() {
    const g = S.g;
    const st = E.current(g);
    animateStats();
    if (st.s === 'career') spinReel();
    if (st.s === 'budget') bindBudget();
    if (st.s === 'event' && !(g.view && g.view.result)) sound('card');
    if (st.s === 'paycheck') sound('coin');
    if (st.s === 'lesson' && !S.learnMore && !(g.view.news || []).length) later(reduceMotion() ? 8000 : 6000, () => next());
    if (st.s === 'wrap') later(3500, () => { if (E.current(S.g).s === 'wrap') next(); });
    const f = app.querySelector('.bottom-bar [autofocus], .card-area [autofocus]');
    if (f && !f.disabled) f.focus({ preventScroll: true });
  }

  function animateStats() {
    const g = S.g;
    const s = E.stats(g);
    const prev = S.shown;
    S.shown = s;
    if (!prev || reduceMotion()) return;
    for (const k of Object.keys(s)) {
      if (Math.abs(s[k] - prev[k]) < 0.5) continue;
      const el = app.querySelector(`[data-stat="${k}"]`);
      if (!el) continue;
      const isMoney = k !== 'cs' && k !== 'wb';
      const good = (s[k] > prev[k]) === (k !== 'debt');
      el.parentElement.classList.add(good ? 'flash-good' : 'flash-bad');
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / 600);
        const val = prev[k] + (s[k] - prev[k]) * (1 - Math.pow(1 - p, 3));
        el.textContent = isMoney ? money(val) : Math.round(val);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }

  function next() {
    const g = S.g;
    S.tip = null; S.learnMore = false; S.menuOpen = false;
    E.act(g, null);
    afterAct();
  }
  function afterAct() {
    const g = S.g;
    if (g.done) onGameDone();
    Store.saveGame(g);
    render();
    const area = document.getElementById('cardArea');
    if (area) area.scrollTop = 0;
    root.scrollTo && root.scrollTo(0, 0);
  }

  // ---------- Year-End Report ----------
  function onGameDone() {
    const g = S.g;
    if (g.posted) return;
    const rec = Store.recordGame(g);
    g.posted = true;
    g.verified = rec.verified;
    const p = Store.player();
    p.games = (p.games || 0) + 1;
    Store.savePlayer(p);
    Store.clearGame();
    S.lbHighlight = rec.verified ? rec.game_id : null;
    sound('good');
  }

  function reportScreen(g) {
    const f = g.final;
    const p = Store.player();
    const needAfterQuiz = !p.quizAfter && p.quizBefore;
    const part = (label, key, max) => `<div class="part"><div class="part-head"><span>${label}</span><span><b>${f.parts[key]}</b> / ${max} · <span class="grade g${f.partGrades[key]}">${f.partGrades[key]}</span></span></div>
      <div class="part-bar"><span style="width:${(f.parts[key] / max) * 100}%"></span></div></div>`;
    const dec = (l, good) => `<li class="panel tight ${good ? 'good-edge' : 'bad-edge'}">
      <div class="small muted">Month ${l.m} · ${esc(l.id)}</div>
      <div><b>${esc(l.title)}</b></div>
      <div>You chose: ${esc(l.choiceText)}</div>
      <div class="small">${l.impact ? `Effect on your year: <b class="${l.impact > 0 ? 'good' : 'bad'}">${signed(l.impact, true)}</b>` : ''}${l.sp ? ` · ★ +${l.sp} smart points` : ''}</div>
      <div class="small muted">${esc(l.why)}</div></li>`;
    const earned = new Set(f.badges);
    return `<div class="game report">
      <header class="topbar"><span>${mark(32)}</span><div class="month"><div class="month-label">CubLife by Radicubs Finance</div></div><span></span></header>
      <main class="card-area">
        <div class="panel score-hero">
          <div class="eyebrow">Year-End Report · ${esc(careerTitle(g.careerId))}</div>
          <div class="life-score" aria-label="Life Score ${f.life}">${f.life}</div>
          <div class="grade-line"><span class="grade big g${f.grade}">${f.grade}</span> <span class="headline">"${esc(f.headline)}"</span></div>
          ${g.test ? '<p class="small warn">Test game: kept on this device only. It is not posted to any leaderboard or sent to the sheet.</p>'
            : g.verified === false ? '<p class="small warn">This game could not be verified and was not posted to the leaderboard.</p>' : ''}
        </div>
        <div class="panel">
          ${part('Net worth growth', 'nw', 400)}
          <p class="small muted">Net worth ${money(f.nwStart)} → ${money(f.nwEnd)} (${signed(f.growth, true)}). Full points at ${money(1.5 * f.par)} growth for this career.</p>
          ${part('Credit score', 'cs', 250)}
          <p class="small muted">Final score ${f.stats.cs}. Full points at 800.</p>
          ${part('Wellbeing', 'wb', 150)}
          <p class="small muted">Average Wellbeing across 12 months: ${f.avgWb}.</p>
          ${part('Smart decisions', 'sp', 200)}
          <p class="small muted">${g.sp} of ${g.spAvail} smart points on the cards you drew.</p>
        </div>
        <div class="panel">
          <div class="eyebrow">Final stats</div>
          <dl class="facts six">
            <div><dt>Cash</dt><dd>${money(f.stats.cash)}</dd></div><div><dt>Savings</dt><dd>${money(f.stats.savings)}</dd></div>
            <div><dt>Debt</dt><dd class="bad">${money(f.stats.debt)}</dd></div><div><dt>Credit score</dt><dd>${f.stats.cs}</dd></div>
            <div><dt>Investments</dt><dd>${money(f.stats.investments)}</dd></div><div><dt>Wellbeing</dt><dd>${f.stats.wb}</dd></div>
          </dl>
          <p class="small muted">Emergency fund: ${f.efMonths.toFixed(1)} months of bills.</p>
        </div>
        <div class="panel">
          <div class="eyebrow">Badges · ${f.badges.length} of ${E.BADGES.length}</div>
          <div class="badges">${E.BADGES.map((b, i) => `<div class="badge ${earned.has(b.id) ? 'earned' : ''}" style="--i:${i}" title="${esc(b.how)}">
            <span class="badge-icon" aria-hidden="true">${badgeIcon(b.id)}</span><span class="badge-name">${esc(b.name)}</span><span class="small muted">${esc(b.how)}</span></div>`).join('')}</div>
        </div>
        ${f.decisions.best.length ? `<h3>Your best decisions</h3><ol class="decisions">${f.decisions.best.map((l) => dec(l, true)).join('')}</ol>` : ''}
        ${f.decisions.worst.length ? `<h3>Decisions to rethink</h3><ol class="decisions">${f.decisions.worst.map((l) => dec(l, false)).join('')}</ol>` : ''}
        <div class="row center"><button class="btn" data-a="share">Share my score</button></div>
      </main>
      <div class="bottom-bar">${needAfterQuiz
        ? '<button class="btn primary big" data-a="afterQuiz">Next: Money IQ after-quiz</button>'
        : '<button class="btn primary big" data-a="toBoard">See Leaderboard</button>'}</div>
    </div>`;
  }
  function badgeIcon(id) {
    return { scam: '🛡', efund: '☂', debt: '⛓', credit: '📈', match: '🤝', steady: '⚓', budget: '📊', hustle: '⚡', balance: '☯', comeback: '↺' }[id] || '★';
  }

  // ---------- Share image ----------
  function shareImage() {
    const g = S.g;
    const f = g.final;
    const cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 1080;
    const x = cv.getContext('2d');
    x.fillStyle = '#101215'; x.fillRect(0, 0, 1080, 1080);
    x.fillStyle = '#1B1D23'; x.fillRect(60, 60, 960, 960);
    x.strokeStyle = '#5DDB27'; x.lineWidth = 14; x.beginPath(); x.arc(180, 180, 70, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.moveTo(135, 190); x.lineTo(155, 182); x.lineTo(175, 225); x.lineTo(200, 140); x.lineTo(235, 140); x.stroke();
    x.fillStyle = '#F5C542'; x.beginPath(); x.arc(220, 200, 22, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#FFFFFF'; x.font = 'bold 64px "Space Mono", monospace'; x.fillText('CubLife', 290, 190);
    x.fillStyle = '#A0A6B1'; x.font = '32px Inter, sans-serif'; x.fillText('by Radicubs Finance', 292, 235);
    x.fillStyle = '#A0A6B1'; x.font = '36px Inter, sans-serif'; x.fillText('Life Score', 120, 400);
    x.fillStyle = '#5DDB27'; x.font = 'bold 220px "Space Mono", monospace'; x.fillText(String(f.life), 110, 600);
    x.fillStyle = '#F5C542'; x.font = 'bold 120px "Space Mono", monospace'; x.fillText(f.grade, 820, 600);
    x.fillStyle = '#FFFFFF'; x.font = '44px Inter, sans-serif'; x.fillText(`"${f.headline}"`, 120, 700);
    x.fillStyle = '#A0A6B1'; x.font = '36px Inter, sans-serif';
    x.fillText(`${careerTitle(g.careerId)} · ${f.badges.length} badges`, 120, 780);
    x.fillText(`Played as ${g.nickname}`, 120, 840);
    x.fillStyle = '#5DDB27'; x.font = 'bold 36px Inter, sans-serif'; x.fillText('Live a year. Learn for life.', 120, 950);
    cv.toBlob((blob) => {
      const file = new File([blob], 'cublife-score.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'My CubLife score' }).catch(() => {});
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'cublife-score.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    });
  }

  // ---------- Leaderboard ----------
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  function openBoard(tab) {
    S.lbTab = tab || S.lbTab;
    S.screen = 'leaderboard';
    render();
    loadShared();
  }
  // Sends any waiting scores first, so a game just finished shows up on the shared board.
  async function loadShared() {
    if (!Store.sharedBoardAvailable()) return;
    const key = S.lbFilter;
    S.shared = { key, status: 'loading', data: S.shared && S.shared.key === key ? S.shared.data : null };
    if (S.screen === 'leaderboard') render();
    let next;
    try {
      await Store.flushOutbox();
      next = { key, status: 'ok', data: await Store.fetchSharedBoard(key) };
    } catch (e) {
      next = { key, status: 'error', data: null };
    }
    if (S.lbFilter !== key) return;
    S.shared = next;
    if (S.screen === 'leaderboard') render();
  }

  function boardRow(r, isMe) {
    return `<tr class="lb-row ${isMe ? 'me' : ''}">
      <td class="rank">${r.rank}</td>
      <td>${esc(r.nickname)}${r.count > 1 ? ` <span class="muted small">x${r.count} games</span>` : ''}</td>
      <td class="num">${r.life_score}</td>
      <td><span class="grade g${esc(r.grade)}">${esc(r.grade)}</span></td>
      <td class="hide-sm">${esc(careerTitle(r.career))}</td>
      <td class="hide-sm badge-mini" aria-label="${r.badges.length} badges">${r.badges.map(badgeIcon).join('')}</td>
      <td class="hide-sm muted">${fmtDate(r.finished_at)}</td>
    </tr>`;
  }
  function boardTable(list, me, playerCount) {
    if (!list.length) return '<p class="panel muted">No finished games yet. Play a full year to post the first score.</p>';
    return `<table class="lb">
      <thead><tr><th>#</th><th>Nickname</th><th>Score</th><th>Grade</th><th class="hide-sm">Career</th><th class="hide-sm">Badges</th><th class="hide-sm">Date</th></tr></thead>
      <tbody>${list.map((r) => boardRow(r, r.isMe)).join('')}</tbody>
      ${me && me.rank > list.length ? `<tfoot>${boardRow(me, true)}<tr><td colspan="7" class="small muted">You: #${me.rank} of ${playerCount.toLocaleString('en-US')}</td></tr></tfoot>` : ''}
    </table>`;
  }
  function careerFilter() {
    return `<div class="filter-row">
      <label for="lbFilter" class="small muted">Career</label>
      <select id="lbFilter" class="input select">
        <option value="">All careers</option>
        ${C.careers.map((c) => `<option value="${c.id}" ${S.lbFilter === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}
      </select>
    </div>`;
  }

  // Shared board: the top 10 players' best scores, from the Google Sheet. Falls back to this device's games.
  const SHARED_TOP = 10;
  function sharedBoardHtml() {
    const p = Store.player();
    const localBoard = (note) => {
      const { list, total } = Store.leaderboard(S.lbFilter);
      list.forEach((r) => { r.isMe = r.player_id === p.id; });
      const mine = list.filter((r) => r.isMe)[0];
      return `<div class="counter"><span class="big-num gold">${total.toLocaleString('en-US')}</span> <span class="muted">games on this device</span></div>
        ${careerFilter()}
        <p class="small muted">${note}</p>
        ${boardTable(list.slice(0, SHARED_TOP), mine, list.length)}`;
    };
    if (!Store.sharedBoardAvailable()) {
      // Not connected yet (game/config.js has no sheetUrl).
      return localBoard('The shared leaderboard is coming soon. For now, this shows games played on this device.');
    }
    const sh = S.shared;
    const pending = Store.pendingGames();
    const pendingNote = pending
      ? `<p class="small warn">${pending === 1 ? 'Your latest score is' : pending + ' of your scores are'} still being sent.${navigator.onLine === false ? ' It will post when you are back online.' : ''}</p>`
      : '';
    if (!sh || (sh.status === 'loading' && !sh.data)) {
      return `<div class="counter"><span class="big-num muted">…</span></div>${careerFilter()}<p class="panel muted center-text" aria-live="polite">Loading the leaderboard…</p>`;
    }
    if (sh.status === 'error') {
      return `<div class="panel"><p class="warn">Couldn't reach the shared leaderboard.</p>
        <button class="btn" data-a="retryBoard">Try again</button></div>
        ${pendingNote}${localBoard('Meanwhile, here are the games played on this device.')}`;
    }
    const d = sh.data;
    return `<div class="counter"><span class="big-num gold">${d.total.toLocaleString('en-US')}</span> <span class="muted">games played</span>${sh.status === 'loading' ? ' <span class="small muted">· updating</span>' : ''}</div>
      ${careerFilter()}
      ${pendingNote}
      <div class="eyebrow center-text">Top ${SHARED_TOP}${S.lbFilter ? ' · ' + esc(careerTitle(S.lbFilter)) : ''}</div>
      ${boardTable(d.list.slice(0, SHARED_TOP), d.me, d.players)}
      ${d.me && d.me.rank <= SHARED_TOP ? `<p class="center-text small good">You're #${d.me.rank} of ${d.players.toLocaleString('en-US')} players.</p>` : ''}`;
  }

  // Personal board: this player's own games, best first, with a progress chart.
  function myBoardHtml() {
    const mine = Store.myGames().filter((r) => !S.lbFilter || r.career === S.lbFilter);
    if (!mine.length) {
      return `${careerFilter()}<p class="panel muted">${S.lbFilter ? 'No games in this career yet.' : 'Finish a full year to start your personal leaderboard.'}</p>`;
    }
    const byTime = mine.slice().sort((a, b) => a.finished_at.localeCompare(b.finished_at));
    const ranked = mine.slice().sort((a, b) => b.life_score - a.life_score || a.finished_at.localeCompare(b.finished_at));
    const best = ranked[0];
    const avg = Math.round(mine.reduce((s, r) => s + r.life_score, 0) / mine.length);
    const change = byTime[byTime.length - 1].life_score - byTime[0].life_score;
    const shared = S.shared && S.shared.status === 'ok' && !S.lbFilter && S.shared.data.me;
    return `${careerFilter()}
      <div class="mystats">
        <div><div class="eyebrow">Best</div><div class="big-num gold">${best.life_score}</div></div>
        <div><div class="eyebrow">Games</div><div class="big-num">${mine.length}</div></div>
        <div><div class="eyebrow">Average</div><div class="big-num">${avg}</div></div>
        <div><div class="eyebrow">First → latest</div><div class="big-num ${change >= 0 ? 'good' : 'bad'}">${mine.length > 1 ? (change >= 0 ? '+' : '') + change : '-'}</div></div>
      </div>
      ${shared ? `<p class="center-text small">On the shared board you're <b>#${shared.rank}</b> of ${S.shared.data.players.toLocaleString('en-US')} players.</p>` : ''}
      ${byTime.length > 1 ? sparkline(byTime) : ''}
      <table class="lb">
        <thead><tr><th>#</th><th>Score</th><th>Grade</th><th>Career</th><th class="hide-sm">Badges</th><th class="hide-sm">Date</th></tr></thead>
        <tbody>${ranked.map((r, i) => `<tr class="lb-row ${r === best ? 'me' : ''}">
          <td class="rank">${i + 1}</td>
          <td class="num">${r.life_score}${r === best ? ' <span class="gold small" aria-label="best score">★</span>' : ''}</td>
          <td><span class="grade g${r.grade}">${r.grade}</span></td>
          <td>${esc(careerTitle(r.career))}</td>
          <td class="hide-sm badge-mini" aria-label="${r.badges.length} badges">${r.badges.map(badgeIcon).join('')}</td>
          <td class="hide-sm muted">${fmtDate(r.finished_at)}</td>
        </tr>`).join('')}</tbody>
      </table>
      <p class="small muted">Your personal board is saved on this device.</p>`;
  }
  // Life Score over your games, in the order you played them.
  function sparkline(byTime) {
    const w = 320, h = 90, pad = 14;
    const xs = (i) => pad + (i * (w - 2 * pad)) / (byTime.length - 1);
    const ys = (v) => h - pad - (v / 1000) * (h - 2 * pad);
    const pts = byTime.map((r, i) => `${xs(i).toFixed(1)},${ys(r.life_score).toFixed(1)}`).join(' ');
    const top = Math.max(...byTime.map((r) => r.life_score));
    return `<figure class="spark panel tight">
      <figcaption class="eyebrow">Life Score by game (dashed line = 500)</figcaption>
      <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Scores in order played: ${byTime.map((r) => r.life_score).join(', ')}">
        <line x1="${pad}" x2="${w - pad}" y1="${ys(500)}" y2="${ys(500)}" class="spark-grid"/>
        <polyline points="${pts}" class="spark-line"/>
        ${byTime.map((r, i) => `<circle cx="${xs(i).toFixed(1)}" cy="${ys(r.life_score).toFixed(1)}" r="${r.life_score === top ? 5 : 3.5}" class="${r.life_score === top ? 'spark-best' : 'spark-dot'}"/>`).join('')}
      </svg>
    </figure>`;
  }

  function leaderboardScreen() {
    const tab = S.lbTab;
    return `<div class="game">
      <header class="topbar"><span>${mark(32)}</span><div class="month"><div class="month-label">Leaderboard</div></div><span></span></header>
      <main class="card-area">
        <div class="tabs" role="tablist" aria-label="Leaderboards">
          <button role="tab" class="tab ${tab === 'everyone' ? 'on' : ''}" aria-selected="${tab === 'everyone'}" data-a="lbTab" data-t="everyone">Everyone</button>
          <button role="tab" class="tab ${tab === 'mine' ? 'on' : ''}" aria-selected="${tab === 'mine'}" data-a="lbTab" data-t="mine">My games</button>
        </div>
        <div role="tabpanel">${tab === 'mine' ? myBoardHtml() : sharedBoardHtml()}</div>
        <details class="team"><summary class="small muted">Team: data export</summary>
          <div class="row"><button class="btn" data-a="csvGames">Games CSV</button><button class="btn" data-a="csvQuiz">Money IQ CSV</button></div>
        </details>
      </main>
      <div class="bottom-bar row">
        <button class="btn" data-a="home">Home</button>
        <button class="btn primary" data-a="playAgain">Play Again</button>
      </div>
    </div>`;
  }

  function download(name, text) {
    const blob = new Blob([text], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- Test mode (game/index.html?test) ----------
  // A panel for the team to play through quickly: auto-play steps, months or the whole year, jump to a month,
  // start as a chosen career, or reset saved data. Nothing played in test mode is sent to the sheet.
  function autoStep(mode) {
    if (S.screen === 'quiz') {
      const z = S.quiz;
      const q = C.quiz.versions[z.version].find((x) => x.n === z.order[z.i]);
      z.answers[q.n] = mode === 'best' ? q.a : mode === 'first' ? z.answerOrder[q.n][0] : Math.floor(Math.random() * 4);
      actions.quizNext();
      return true;
    }
    if (S.screen !== 'game' || !S.g || S.g.done) return false;
    const g = S.g;
    const st = E.current(g);
    E.enter(g);
    if (st.s === 'housing') {
      const ids = C.housing.options.map((o) => o.id);
      actions.house({ dataset: { id: mode === 'random' ? ids[Math.floor(Math.random() * ids.length)] : ids[0] } });
      return true;
    }
    if (st.s === 'budget') {
      const invest = g.month >= E.R.investUnlockMonth;
      const r = Math.random;
      S.budget = null;
      E.act(g, mode === 'random' ? { savings: r(), wants: r(), extra: r(), invest: r() }
        : invest ? { savings: 40, wants: 30, extra: 10, invest: 20 } : { savings: 50, wants: 30, extra: 20 });
      afterAct();
      return true;
    }
    if (st.s === 'event' && !(g.view && g.view.result)) {
      const choices = E.eventChoices(g, st.id);
      let k = choices[0].k;
      if (mode === 'random') k = choices[Math.floor(Math.random() * choices.length)].k;
      if (mode === 'best') { const b = E.eventBest(g, st.id); k = choices.slice().sort((x, y) => (b[y.k] || 0) - (b[x.k] || 0))[0].k; }
      E.act(g, k);
      afterAct();
      return true;
    }
    next();
    return true;
  }
  function autoUntil(stop, mode) {
    for (let guard = 0; guard < 3000 && !stop(); guard++) if (!autoStep(mode)) break;
  }
  function testPanel() {
    let el = document.getElementById('testPanel');
    if (!el) {
      el = document.createElement('aside');
      el.id = 'testPanel';
      el.className = 'testpanel';
      el.setAttribute('aria-label', 'Test mode');
      el.innerHTML = `<button class="tp-toggle" data-t="toggle" aria-expanded="true">TEST MODE</button>
        <div class="tp-body">
          <p class="tp-note">Games and quiz answers here stay on this device and are never sent to the sheet or leaderboards.</p>
          <label class="tp-line">Choices <select id="tpMode"><option value="best">Best</option><option value="random">Random</option><option value="first">First</option></select></label>
          <div class="tp-row"><button data-t="step">Next step</button><button data-t="month">Finish month</button><button data-t="year">Finish year</button></div>
          <div class="tp-row"><select id="tpMonth" aria-label="Month">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">Month ${i + 1}</option>`).join('')}</select><button data-t="skip">Skip to month</button></div>
          <div class="tp-row"><select id="tpCareer" aria-label="Career">${C.careers.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select><button data-t="career">New game as</button></div>
          <div class="tp-row"><button data-t="reset" class="tp-danger">Reset saved data</button></div>
          <dl class="tp-info" id="tpInfo"></dl>
        </div>`;
      document.body.appendChild(el);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-t]');
        if (!b) return;
        const mode = document.getElementById('tpMode').value;
        const t = b.dataset.t;
        if (t === 'toggle') { const open = el.classList.toggle('closed'); b.setAttribute('aria-expanded', String(!open)); return; }
        if (t === 'step') autoStep(mode);
        if (t === 'month') { const m = S.g && S.g.month; autoUntil(() => !S.g || S.g.done || (S.g.month !== m && S.g.qi === 0), mode); }
        if (t === 'year') autoUntil(() => S.screen === 'game' && S.g && S.g.done, mode);
        if (t === 'skip') {
          const target = Number(document.getElementById('tpMonth').value);
          autoUntil(() => !S.g || S.g.done || (S.g.housingId && S.g.month >= target && (S.g.month > target || S.g.qi === 0)), mode);
        }
        if (t === 'career') {
          if (S.g && !S.g.done && !confirm('Throw away the current game and start a new one?')) return;
          Store.clearGame();
          S.g = null;
          S.testCareer = document.getElementById('tpCareer').value;
          play(); // goes through nickname and the before-quiz first if this device hasn't done them
        }
        if (t === 'reset') {
          if (!confirm('Delete everything CubLife saved in this browser (player, games, quiz answers)?')) return;
          Object.keys(localStorage).filter((k) => k.startsWith('cublife.')).forEach((k) => localStorage.removeItem(k));
          location.reload();
        }
      });
    }
    const g = S.g;
    const st = g ? E.current(g) : null;
    const info = g ? [
      ['Seed', g.seed], ['Career', careerTitle(g.careerId)], ['Step', `Month ${g.month} · ${st.s}${st.id ? ' ' + st.id : ''}`],
      ['Smart points', `${g.sp} of ${g.spAvail}`], ['Card', `${money(g.card)} of ${money(g.cardLimit)}`],
      ['Flags', Object.keys(g.flags).filter((k) => g.flags[k]).join(', ') || 'none']
    ] : [['Screen', S.screen]];
    document.getElementById('tpInfo').innerHTML = info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  }

  // ---------- Flow ----------
  function startNewGame() {
    const p = Store.player();
    const prior = Store.games().filter((r) => r.player_id === p.id).length;
    const opts = { playerId: p.id, nickname: p.nickname, gameNumber: prior + 1, gameId: Store.randomId('g_'), test: Store.isTest() };
    S.g = E.newGame(opts);
    // Test panel "New game as…": redraw until the career draw lands on the chosen career.
    const want = S.testCareer;
    S.testCareer = null;
    for (let i = 0; want && S.g.careerId !== want && i < 1000; i++) S.g = E.newGame(opts);
    S.shown = null; S.budget = null; S.reel = null;
    Store.saveGame(S.g);
    S.screen = 'game';
    render();
  }
  function play() {
    const p = Store.player();
    if (S.g && !S.g.done) { S.screen = 'game'; S.shown = null; render(); return; }
    if (!p.nickname) { S.afterNick = 'play'; S.screen = 'nickname'; render(); return; }
    if (!p.quizBefore) { startQuiz('before', startNewGame); return; }
    startNewGame();
  }

  const actions = {
    play,
    newGame: () => { if (confirm('Start over? Your current game will not be saved.')) { Store.clearGame(); S.g = null; play(); } },
    howto: () => { S.howto = 0; S.howtoReturn = 'title'; S.screen = 'howto'; render(); },
    menuHow: () => { S.menuOpen = false; S.howto = 0; S.howtoReturn = 'game'; S.screen = 'howto'; render(); },
    howNext: () => { S.howto = Math.min(HOWTO.length - 1, S.howto + 1); render(); },
    howPrev: () => { S.howto = Math.max(0, S.howto - 1); render(); },
    howDone: () => { S.screen = S.howtoReturn || 'title'; render(); },
    leaderboard: () => { S.lbHighlight = null; openBoard('everyone'); },
    lbTab: (el) => { S.lbTab = el.dataset.t; render(); if (S.lbTab === 'everyone' && (!S.shared || S.shared.status !== 'ok')) loadShared(); },
    retryBoard: () => loadShared(),
    changeName: () => { S.afterNick = 'title'; S.screen = 'nickname'; render(); },
    saveNick: () => {
      const v = document.getElementById('nick').value.trim();
      if (!Store.checkNickname(v).ok) return;
      const p = Store.player(); p.nickname = v; Store.savePlayer(p);
      if (S.g && !S.g.done) S.g.nickname = v;
      if (S.afterNick === 'play') play(); else { S.screen = 'title'; render(); }
    },
    retake: () => startQuiz('retake'),
    quizPick: (el) => { S.quiz.answers[S.quiz.order[S.quiz.i]] = Number(el.dataset.c); render(); },
    quizNext: () => {
      const z = S.quiz;
      if (z.answers[z.order[z.i]] === undefined) return;
      if (z.i < z.order.length - 1) { z.i++; render(); } else finishQuiz();
    },
    sound: () => { const s = Store.settings(); s.sound = !s.sound; Store.saveSettings(s); S.menuOpen = false; render(); sound('coin'); },
    menu: () => { S.menuOpen = !S.menuOpen; render(); },
    restart: () => { if (confirm('Restart with a new career? This game will not count.')) { Store.clearGame(); S.g = null; S.menuOpen = false; startNewGame(); } },
    quit: () => { if (confirm('Quit this game? Unfinished games never post to the leaderboard.')) { Store.clearGame(); S.g = null; S.menuOpen = false; S.screen = 'title'; render(); } },
    statTip: (el) => { S.tip = S.tip === el.dataset.k ? null : el.dataset.k; render(); },
    learnMore: () => { S.learnMore = true; render(); },
    next: () => next(),
    house: (el) => { E.act(S.g, el.dataset.id); S.shown = null; afterAct(); },
    confirmBudget: () => {
      const b = S.budget;
      const alloc = b ? { savings: b.p[0], wants: b.p[1], extra: b.p[2], invest: b.p[3] } : { savings: 100 };
      S.budget = null;
      E.act(S.g, alloc);
      afterAct();
    },
    choose: (el) => {
      const res = E.act(S.g, el.dataset.k);
      sound(res && res.best ? 'good' : 'bad');
      afterAct();
    },
    share: () => shareImage(),
    afterQuiz: () => startQuiz('after'),
    toBoard: () => openBoard('everyone'),
    home: () => { S.screen = 'title'; S.g = Store.loadGame(); render(); },
    // A game still in progress (left from the title screen) is resumed, never thrown away.
    playAgain: () => { S.g = Store.loadGame(); play(); },
    csvGames: () => download('cublife-games.csv', Store.exportGamesCsv()),
    csvQuiz: () => download('cublife-money-iq.csv', Store.exportQuizCsv()),
    noop: () => {}
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) {
      if (S.menuOpen && !e.target.closest('.menu')) { S.menuOpen = false; render(); }
      return;
    }
    const fn = actions[el.dataset.a];
    if (fn) { e.preventDefault(); fn(el); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'lbFilter') { S.lbFilter = e.target.value; render(); if (S.lbTab === 'everyone') loadShared(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.menuOpen) { S.menuOpen = false; render(); }
    if (S.screen === 'howto' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) actions[e.key === 'ArrowRight' ? 'howNext' : 'howPrev']();
  });
  // Swipe between How to Play panels.
  let touchX = null;
  document.addEventListener('touchstart', (e) => { if (S.screen === 'howto') touchX = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 50) actions[dx < 0 ? 'howNext' : 'howPrev']();
  });

  // Offline support (works when served over http/https).
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  render();
})(this);
