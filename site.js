// CubLife website: shared header and footer, plus the page-specific parts (chapters, the card game
// on play.html, the leaderboard). Chapter text comes straight from the game's content files, so the site and the game match.
(function () {
  'use strict';
  const C = window.CubContent || {};
  const page = document.body.dataset.page;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const CHAPTER_COLORS = ['#68c548', '#f5c542', '#4fd1c5', '#f0787c', '#7fb2ff'];
  const chapterColor = (n) => CHAPTER_COLORS[(n - 1) % CHAPTER_COLORS.length];
  const chapterUrl = (n) => `chapter.html?n=${n}`;

  // Placeholder circle mark, the same one the game uses. Swap in the official Radicubs Finance artwork.
  const mark = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="29" fill="none" stroke="#5DDB27" stroke-width="5"/>
    <path d="M14 34 L21 31 L28 46 L38 16 L50 16" fill="none" stroke="#5DDB27" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="44" cy="38" r="8" fill="#F5C542"/></svg>`;

  // ---------- Header and footer ----------
  const NAV = [
    { href: 'chapters.html', label: 'Chapters', page: 'chapters' },
    { href: 'leaderboard.html', label: 'Leaderboard', page: 'leaderboard' },
    { href: 'about.html', label: 'About', page: 'about' },
    { href: 'play.html', label: 'Play CubLife', page: 'play', cls: 'nav-play' }
  ];
  function chrome() {
    const active = page === 'chapter' ? 'chapters' : page;
    const header = document.querySelector('[data-site-header]');
    if (header) {
      header.outerHTML = `<a class="skip" href="#main">Skip to content</a>
        <header class="site-header"><div class="wrap">
          <a class="brand" href="index.html" aria-label="CubLife home"${active === 'home' ? ' aria-current="page"' : ''}>${mark(32)}<span>CubLife</span></a>
          <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path class="l1" d="M4 7h16"/><path class="l2" d="M4 12h16"/><path class="l3" d="M4 17h16"/></svg><span class="sr">Menu</span></button>
          <nav class="nav" id="site-nav" aria-label="Main">
            ${NAV.map((n) => `<a href="${n.href}" class="${n.cls || ''}" ${n.page === active ? 'aria-current="page"' : ''}>${n.label}</a>`).join('')}
          </nav>
        </div></header>`;
      const toggle = document.querySelector('.nav-toggle');
      const nav = document.getElementById('site-nav');
      toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(open));
      });
      nav.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !nav.classList.contains('open')) return;
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      });
    }
    const footer = document.querySelector('[data-site-footer]');
    if (footer) {
      const links = [['index.html#rules', 'How to play'], ['chapters.html', 'Chapters & lessons'], ['play.html', 'Play online'], ['leaderboard.html', 'Leaderboard'], ['about.html', 'About the project']];
      footer.outerHTML = `<footer class="site-footer"><div class="wrap foot-grid">
        <div class="foot-brand"><a class="brand" href="index.html">${mark(28)}<span>CubLife</span></a>
          <p>A free money card game for 2 to 6 players. Live one year of adult money, learn the moves that last a lifetime.</p></div>
        <nav class="foot-nav" aria-label="Footer">${links.filter((l) => !l[0].startsWith(page + '.html')).map((l) => `<a href="${l[0]}">${l[1]}</a>`).join('')}</nav>
        <div class="foot-meta"><p>Made by <b>Radicubs Finance</b>, a branch of Radicubs Robotics Inc.</p><p class="foot-small">73 printed cards · 5 chapters · 15 lessons · No accounts needed</p></div>
      </div></footer>`;
    }
  }

  // ---------- Shared pieces ----------
  // The written lessons (content/lessons.js) when the page loads them; the game's short lesson cards otherwise.
  const LESSONS = window.CubLessons ? window.CubLessons.chapters : null;
  const chapterList = () => LESSONS || C.lessons.chapters;
  const cardsFor = (cat) => (window.CubCards && cat ? window.CubCards.events.filter((e) => e.cat === cat) : []);
  const pad2 = (n) => String(n).padStart(2, '0');
  const arrow = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const rangeOf = (c) => `Months ${c.months[0]}&ndash;${c.months[c.months.length - 1]}`;
  function timeline() {
    return `<ol class="chrows" aria-label="The five chapters">${chapterList().map((c) => `
      <li style="--chapter-accent:${chapterColor(c.n)}"><a class="chrow" href="${chapterUrl(c.n)}">
        <span class="chrow-num" aria-hidden="true">${pad2(c.n)}</span>
        <span class="chrow-main">
          <span class="chrow-range">Chapter ${c.n} &middot; ${rangeOf(c)}</span>
          <span class="chrow-title">${esc(c.name)}</span>
          <span class="chrow-goal">${esc(c.goal)}</span>
          ${c.lessons ? `<span class="chrow-lessons">${c.lessons.map((l, i) => `<span><i>${i + 1}</i>${esc(l.title)}</span>`).join('')}</span>` : ''}
        </span>
        <span class="chrow-art" aria-hidden="true"><img src="cardgame/cards/EV-${['E1', 'S1', 'C1', 'P1', 'G1'][c.n - 1]}.png" alt="" width="750" height="1050" loading="lazy"></span>
        <span class="chrow-go">${arrow}</span>
      </a></li>`).join('')}</ol>`;
  }
  // Small charts for the worked examples: a stacked bar (parts of one whole) or compared bars.
  const fmt = (v, unit) => (unit === '%' ? v + '%' : v % 1 ? '$' + v.toFixed(2) : money(v));
  function chart(ch) {
    if (!ch) return '';
    if (ch.type === 'stack') {
      const total = ch.parts.reduce((a, p) => a + p.value, 0);
      return `<figure class="chart chart-stack"><figcaption>${esc(ch.title)}</figcaption>
        <div class="stack" role="img" aria-label="${esc(ch.title)}: ${ch.parts.map((p) => `${p.label} ${fmt(p.value, ch.unit)}`).join(', ')}">${ch.parts.map((p, i) => `<span style="--w:${(p.value / total) * 100}%;--c:${p.color};--d:${i * 120}ms"></span>`).join('')}</div>
        <ul class="legend">${ch.parts.map((p) => `<li style="--c:${p.color}"><b>${fmt(p.value, ch.unit)}</b>${esc(p.label)}</li>`).join('')}</ul>
        ${ch.note ? `<p class="chart-note">${esc(ch.note)}</p>` : ''}</figure>`;
    }
    const max = Math.max(...ch.bars.map((b) => b.value)) || 1;
    return `<figure class="chart chart-bars"><figcaption>${esc(ch.title)}</figcaption>
      <ul>${ch.bars.map((b, i) => `<li style="--c:${b.color};--d:${i * 140}ms"><span class="cb-label">${esc(b.label)}</span>
        <span class="cb-track"><span class="cb-fill" style="--w:${Math.max(1.2, (b.value / max) * 100)}%">${b.inner ? `<span class="cb-inner" style="--iw:${(b.inner / b.value) * 100}%"></span>` : ''}</span></span>
        <b class="cb-val">${fmt(b.value, ch.unit)}</b></li>`).join('')}</ul>
      ${ch.note ? `<p class="chart-note">${esc(ch.note)}</p>` : ''}</figure>`;
  }
  // Fade things up as they scroll into view; charts fill in the same way.
  function reveal(sel) {
    const els = document.querySelectorAll(sel);
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => { e.classList.add('rv'); io.observe(e); });
  }
  // One written lesson: the takeaway, the full text, a worked example, something to try and where the facts came from.
  function lessonArticle(l, i, color) {
    return `<article class="lesson-full" id="lesson-${i + 1}" style="--chapter-accent:${color}">
      <p class="lesson-num">Lesson ${i + 1}</p>
      <h2>${esc(l.title)}</h2>
      <p class="lesson-takeaway">${esc(l.takeaway)}</p>
      ${l.body.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${l.example ? `<aside class="lesson-example${l.card ? ' has-card' : ''}"><div class="ex-row"><div class="ex-text"><p class="ex-kicker">In the game</p><h3>${esc(l.example.title)}</h3><p>${esc(l.example.text)}</p></div>${l.card ? `<img class="ex-card" src="cardgame/cards/${esc(l.card)}.png" alt="" width="750" height="1050" loading="lazy">` : ''}</div>${chart(l.chart)}</aside>` : chart(l.chart)}
      ${l.tryThis ? `<p class="lesson-try"><b>Try this.</b> ${esc(l.tryThis)}</p>` : ''}
      ${l.sources && l.sources.length ? `<details class="lesson-sources"><summary>Sources</summary><ul>${l.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></details>` : ''}
    </article>`;
  }
  // A life event from the game as a quick quiz: the situation and choices, with the answer behind a click.
  const CAT_NAME = { earn: 'Earn it', spend: 'Spend & save', credit: 'Credit & debt', protect: 'Protect it', grow: 'Grow it' };
  function cardQuiz(e) {
    const why = window.CubExplain && window.CubExplain.events[e.code];
    return `<li class="quiz" data-answer="${esc(e.answer)}">
      <div class="quiz-q"><p class="quiz-code"><span>${esc(CAT_NAME[e.cat] || '')}<b>${esc(e.code)}</b></span><span class="quiz-state" aria-live="polite"></span></p>
      <h3>${esc(e.title)}</h3>
      <p class="quiz-prompt">${esc(e.prompt)}</p></div>
      <div class="quiz-a"><div class="quiz-choices" role="group" aria-label="Your answer">${Object.keys(e.choices).map((k) => `<button type="button" class="quiz-opt" data-k="${k}"><b>${k}</b><span>${esc(e.choices[k])}</span></button>`).join('')}</div>
      <div class="quiz-reveal" hidden>
        <p class="quiz-answer"><b>${esc(e.answer)} is the smart move.</b> ${esc(e.bottom.charAt(0).toUpperCase() + e.bottom.slice(1))}</p>
        ${why ? `<p>${esc(why)}</p>` : ''}
      </div></div>
    </li>`;
  }
  // Card titles can depend on the player's career; show a neutral version on the site.
  function eventTitle(e) {
    if (typeof e.title !== 'function') return e.title;
    try { return e.title({ career: { extraCard: 'bonus' }, careerHourly: false }); } catch (err) { return e.id; }
  }

  // ---------- Home ----------
  function initHome() {
    // Both sides of the instruction card fit side by side on wide screens; phones keep side 2 folded.
    const side2 = document.getElementById('guideSide2');
    if (side2 && window.matchMedia('(min-width: 861px)').matches) side2.open = true;
    if (side2 && location.hash === '#rules') side2.open = true;
    // Careers: a comparison table straight from the card catalog, so the numbers match the printed
    // Career cards. Pointing at (or focusing) a row shows that career's card beside the table.
    const tbody = document.querySelector('#careerTable tbody');
    if (tbody && window.CubCards) {
      const list = window.CubCards.careers;
      const top = Math.max(...list.map((c) => c.takeHome));
      tbody.innerHTML = list.map((c, i) => `<tr tabindex="0" data-i="${i}">
        <th scope="row">${esc(c.title)}</th>
        <td class="num"><span class="ct-pay"><b>${money(c.takeHome)}</b><i style="--w:${(c.takeHome / top) * 100}%" aria-hidden="true"></i></span></td>
        <td class="num">${c.studentLoan ? money(c.studentLoan) + '/mo' : 'None'}</td>
        <td class="num">${money(c.startCash)}</td></tr>`).join('');
      const img = document.getElementById('careerShow');
      const cap = document.getElementById('careerCap');
      const show = (tr) => {
        const c = list[Number(tr.dataset.i)];
        tbody.querySelectorAll('tr').forEach((r) => r.classList.toggle('is-on', r === tr));
        img.src = `cardgame/cards/${c.id}.png`;
        img.alt = `${c.title} Career card`;
        cap.textContent = `${c.title}: ${money(c.takeHome)} take-home, ${c.studentLoan ? money(c.studentLoan) + ' a month in student loan' : 'no student loan'}, ${money(c.startCash)} to start.`;
      };
      tbody.querySelectorAll('tr').forEach((tr) => {
        tr.addEventListener('mouseenter', () => show(tr));
        tr.addEventListener('focus', () => show(tr));
        tr.addEventListener('click', () => show(tr));
      });
      list.forEach((c) => { const p = new Image(); p.src = `cardgame/cards/${c.id}.png`; });
      show(tbody.querySelector('tr'));
    }
    // The preview card's numbers tick up once, like a live game.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.preview-stats dd').forEach((dd) => {
        const final = dd.textContent;
        const target = Number(final.replace(/[^0-9]/g, ''));
        const pre = final.startsWith('$') ? '$' : '';
        const t0 = performance.now() + 250;
        const tick = (t) => {
          const k = Math.min(1, Math.max(0, (t - t0) / 1100));
          const e = 1 - Math.pow(1 - k, 3);
          dd.textContent = pre + Math.round(target * e).toLocaleString('en-US');
          if (k < 1) requestAnimationFrame(tick); else dd.textContent = final;
        };
        requestAnimationFrame(tick);
      });
    }
    reveal('.score-wrap');
  }

  // ---------- Chapters overview ----------
  function initChapters() {
    document.getElementById('timeline').innerHTML = timeline();
    reveal('.chrows > li');
  }

  // Quiz cards: tap an answer to see whether it was the smart move, with a running score.
  function wireQuiz(section) {
    const quizzes = [...section.querySelectorAll('.quiz')];
    const score = section.querySelector('.quiz-score');
    const update = () => {
      const done = quizzes.filter((q) => q.classList.contains('is-done'));
      const right = done.filter((q) => q.classList.contains('is-right')).length;
      score.innerHTML = `<b>${done.length}</b><span>/${quizzes.length}</span><small>${done.length === quizzes.length && right === quizzes.length ? 'Perfect run' : `${right} right`}</small>`;
      score.style.setProperty('--p', (done.length / quizzes.length) * 100 + '%');
    };
    section.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.quiz-opt');
      if (!btn) return;
      const q = btn.closest('.quiz');
      if (q.classList.contains('is-done')) return;
      const ok = btn.dataset.k === q.dataset.answer;
      q.classList.add('is-done', ok ? 'is-right' : 'is-wrong');
      btn.classList.add('is-picked');
      q.querySelector(`.quiz-opt[data-k="${q.dataset.answer}"]`).classList.add('is-answer');
      q.querySelectorAll('.quiz-opt').forEach((b) => { b.setAttribute('aria-disabled', 'true'); });
      q.querySelector('.quiz-state').textContent = ok ? 'Smart move' : 'Not quite';
      q.querySelector('.quiz-reveal').hidden = false;
      update();
    });
    section.querySelector('.quiz-reset').addEventListener('click', () => {
      quizzes.forEach((q) => {
        q.classList.remove('is-done', 'is-right', 'is-wrong');
        q.querySelectorAll('.quiz-opt').forEach((b) => { b.classList.remove('is-picked', 'is-answer'); b.removeAttribute('aria-disabled'); });
        q.querySelector('.quiz-state').textContent = '';
        q.querySelector('.quiz-reveal').hidden = true;
      });
      update();
    });
    update();
  }

  // Lesson rail: highlights the lesson you are reading and fills a progress line.
  function wireRail() {
    const links = [...document.querySelectorAll('.rail-toc a')];
    const targets = links.map((a) => document.querySelector(a.getAttribute('href')));
    const bar = document.querySelector('.rail-progress i');
    const body = document.querySelector('.ch-body');
    let ticking = false;
    const on = () => {
      ticking = false;
      const y = window.scrollY + window.innerHeight * 0.42;
      let idx = 0;
      targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top + window.scrollY <= y) idx = i; });
      links.forEach((a, i) => a.classList.toggle('is-on', i === idx));
      const r = body.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.5 - r.top) / r.height));
      if (bar) bar.style.transform = `scaleY(${p})`;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(on); } }, { passive: true });
    on();
  }

  // ---------- One chapter ----------
  function initChapter() {
    const n = Number(new URLSearchParams(location.search).get('n'));
    const c = chapterList().find((x) => x.n === n);
    const root = document.getElementById('chapterRoot');
    if (!c) {
      root.innerHTML = `<section class="page-head"><div class="wrap"><h1>Chapter not found</h1>
        <p><a href="chapters.html">See all five chapters</a></p></div></section>`;
      return;
    }
    if (c.lessons) {
      document.title = `Chapter ${c.n}: ${c.name} · CubLife`;
      const color = chapterColor(c.n);
      const cards = cardsFor(c.cat);
      const prev = chapterList().find((x) => x.n === n - 1);
      const nextCh = chapterList().find((x) => x.n === n + 1);
      const all = chapterList();
      const dots = `<nav class="ch-dots" aria-label="All chapters">${all.map((x) => `<a href="${chapterUrl(x.n)}" style="--c:${chapterColor(x.n)}" ${x.n === c.n ? 'aria-current="page"' : ''} title="Chapter ${x.n}: ${esc(x.name)}"><span class="sr">Chapter ${x.n}: ${esc(x.name)}</span></a>`).join('')}</nav>`;
      const card = (x, dir) => `<a class="pager-card ${dir}" href="${chapterUrl(x.n)}" style="--c:${chapterColor(x.n)}"><small>${dir === 'prev' ? '← Previous' : 'Next →'} · Chapter ${x.n}</small><b>${esc(x.name)}</b><span>${esc(x.goal)}</span></a>`;
      root.innerHTML = `
      <section class="page-head chapter-hero" style="--chapter-accent:${color}"><div class="wrap">
        <div class="crumbs"><a href="chapters.html">Chapters</a> / Chapter ${c.n}</div>
        <div class="eyebrow">Chapter ${c.n} &middot; ${rangeOf(c)} of 12</div>
        <h1>${esc(c.name)}</h1>
        <p class="lead">${esc(c.intro)}</p>
        <div class="ch-meta"><span><b>${c.lessons.length}</b> lessons</span><span><b>${cards.length}</b> quiz cards</span><span><b>${c.lessons.reduce((a, l) => a + (l.sources || []).length, 0)}</b> sources</span>${dots}</div>
      </div></section>
      <section class="section tight"><div class="wrap ch-layout" style="--chapter-accent:${color}">
        <div class="reading ch-body">${c.lessons.map((l, i) => lessonArticle(l, i, color)).join('')}</div>
        <aside class="ch-rail"><nav class="rail-toc" aria-label="Lessons in this chapter">
          <p>In this chapter</p>
          <div class="rail-wrap"><span class="rail-progress" aria-hidden="true"><i></i></span>
          <ol>${c.lessons.map((l, i) => `<li><a href="#lesson-${i + 1}"><i>${i + 1}</i>${esc(l.title)}</a></li>`).join('')}${cards.length ? '<li><a href="#cards"><i>?</i>Test yourself with the cards</a></li>' : ''}</ol></div>
        </nav></aside>
      </div></section>
      ${cards.length ? `<section class="section tight quiz-section" id="cards" aria-labelledby="cards-h" style="--chapter-accent:${color}"><div class="wrap">
        <div class="quiz-head">
          <div><p class="eyebrow">Quiz · ${cards.length} real cards</p><h2 id="cards-h">Test yourself with the cards</h2>
          <p class="muted">These are the ${esc(c.name)} life event cards from the game. Read the situation and tap your answer. You will see the smart move and the reason behind it.</p></div>
          <div class="quiz-scorebox"><div class="quiz-score" aria-live="polite"></div><button type="button" class="quiz-reset">Start over</button></div>
        </div>
        <ul class="quiz-list">${cards.map(cardQuiz).join('')}</ul>
      </div></section>` : ''}
      <section class="section tight"><div class="wrap">
        <nav class="pager" aria-label="Other chapters">
          ${prev ? card(prev, 'prev') : '<a class="pager-card prev" href="chapters.html" style="--c:var(--muted)"><small>← All chapters</small><b>The year at a glance</b><span>See all five chapters and their lessons.</span></a>'}
          ${nextCh ? card(nextCh, 'next') : '<a class="pager-card next is-play" href="play.html" style="--c:var(--bright-green)"><small>You finished the chapters →</small><b>Play CubLife</b><span>Put all five chapters to work in a 12-month game.</span></a>'}
        </nav>
      </div></section>`;
      const qs = root.querySelector('.quiz-section');
      if (qs) wireQuiz(qs);
      wireRail();
      reveal('.lesson-full .chart, .quiz-list > li, .pager-card');
      return;
    }
    document.title = `Chapter ${c.n}: ${c.name} · CubLife`;
    const color = chapterColor(c.n);
    const lessons = C.lessons.cards.filter((l) => c.months.includes(l.m));
    const events = C.events.filter((e) => e.ch === c.n);
    const prev = C.lessons.chapters.find((x) => x.n === n - 1);
    const nextCh = C.lessons.chapters.find((x) => x.n === n + 1);
    root.innerHTML = `
      <section class="page-head chapter-hero" style="--chapter-accent:${color}"><div class="wrap">
        <div class="crumbs"><a href="chapters.html">Chapters</a> / Chapter ${c.n}</div>
        <div class="eyebrow">Months ${c.months[0]}&ndash;${c.months[c.months.length - 1]} of 12</div>
        <h1>${esc(c.name)}</h1>
        <p class="lead">${esc(c.goal)}</p>
        <dl class="meta-grid">
          <div><dt>Workshop</dt><dd>${esc(c.workshop || '')}</dd></div>
          <div><dt>Unlocks</dt><dd>${esc(c.unlocks || '')}</dd></div>
        </dl>
      </div></section>
      <section class="section tight"><div class="wrap reading">
        <div class="section-head"><h2>What you'll learn</h2></div>
        <div>${lessons.map((l) => `
          <article class="lesson">
            <div class="eyebrow">Month ${l.m}</div>
            <p class="quote">${esc(l.text)}</p>
            <details><summary>Read the lesson</summary>${l.more.map((p) => `<p>${esc(p)}</p>`).join('')}</details>
          </article>`).join('')}
        </div>
        <details class="event-disclosure"><summary>Life events you might draw</summary>
        <ul class="events-list">${events.map((e) => `
          <li>${e.fixed ? `<span class="tag gold">Always in month ${e.id === 'E1' ? 1 : 11}</span><br>` : ''}${esc(eventTitle(e))}</li>`).join('')}
        </ul>
        </details>
        <nav class="pager" aria-label="Other chapters">
          ${prev ? `<a class="btn" href="${chapterUrl(prev.n)}">← Chapter ${prev.n}: ${esc(prev.name)}</a>` : '<span></span>'}
          ${nextCh ? `<a class="btn" href="${chapterUrl(nextCh.n)}">Chapter ${nextCh.n}: ${esc(nextCh.name)} →</a>` : '<a class="btn" href="chapters.html">All chapters</a>'}
        </nav>
      </div></section>`;
  }

  // ---------- Play ----------
  // play.html hosts the CubLife card game directly (cardgame/ui.js mounts it). The older year-long
  // simulator still runs at game/index.html with its own saves.

  // ---------- Leaderboard ----------
  // Without an online sheet, the board shows the matches finished on this device (the card game saves each one).
  function localBoard(out) {
    let hist = [];
    try { hist = JSON.parse(localStorage.getItem('cublife.pocket.history.v1')) || []; } catch (e) { hist = []; }
    const rows = [];
    hist.forEach((m) => m.players.forEach((p) => rows.push({ ...p, at: m.at, months: m.months, size: m.players.length })));
    rows.sort((a, b) => b.score - a.score);
    const medal = ['gold', 'silver', 'bronze'];
    const initials = (n) => String(n).trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    const date = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const intro = '';
    const climb = `<div class="climb"><h3>How you climb the board</h3>
      <table class="climb-table"><thead><tr><th scope="col">Part</th><th scope="col">How it is scored</th><th scope="col" class="num">Points</th></tr></thead><tbody>
      <tr style="--c:#68c548"><th scope="row">Savings</th><td>Saved plus invested, against 7&times; your take-home pay</td><td class="num">250</td></tr>
      <tr style="--c:#f5c542"><th scope="row">Credit</th><td>Starts at 650. Every bill paid on time pushes it up</td><td class="num">250</td></tr>
      <tr style="--c:#f0787c"><th scope="row">Debt</th><td>Lose 1 point for every $4 you still owe</td><td class="num">250</td></tr>
      <tr style="--c:#7fb2ff"><th scope="row">Wellbeing</th><td>25 points for each point of wellbeing</td><td class="num">250</td></tr></tbody></table>
      <p class="board-note">Scores are saved only on this device: no accounts, nothing leaves your browser.</p></div>`;
    if (!rows.length) {
      out.innerHTML = `${intro}<div class="board-empty">
        <div class="podium is-ghost" aria-hidden="true">${[1, 0, 2].map((r) => `<div class="pod pod-${r + 1}"><span class="pod-av"></span><span class="pod-step">${r + 1}</span></div>`).join('')}</div>
        <div class="board-empty-copy"><h2>No matches yet</h2><p class="muted">Finish a game of CubLife and every player’s Life Score lands here, ranked. The podium is waiting.</p>
        <a class="btn primary big" href="play.html">Play a match <span aria-hidden="true">&rarr;</span></a></div></div>${climb}`;
      return;
    }
    const top = rows.slice(0, 3);
    out.innerHTML = `${intro}<dl class="board-stats">
        <div><dt>Matches</dt><dd>${hist.length}</dd></div>
        <div><dt>Best Life Score</dt><dd>${rows[0].score}</dd></div>
        <div><dt>Average</dt><dd>${Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length)}</dd></div></dl>
      <div class="podium">${[1, 0, 2].filter((r) => top[r]).map((r) => `<div class="pod pod-${r + 1} ${medal[r]}"><span class="pod-av">${esc(initials(top[r].name))}</span><b class="pod-name">${esc(top[r].name)}</b><small>${esc(top[r].career)}</small><span class="pod-score">${top[r].score}</span><span class="pod-step">${r + 1}</span></div>`).join('')}</div>
      <div class="table-wrap" role="region" aria-label="Ranked Life Scores" tabindex="0"><table>
        <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Career</th><th scope="col" class="num">Life Score</th><th scope="col">Match</th></tr></thead>
        <tbody>${rows.slice(0, 10).map((r, i) => `<tr><td><span class="rank r${i + 1}">${i + 1}</span></td><td><b>${esc(r.name)}</b>${r.win ? ' <span class="tag gold">Won</span>' : ''}</td><td class="muted">${esc(r.career)}</td>
          <td class="num"><span class="score-cell"><i style="--w:${r.score / 10}%"></i>${r.score}</span></td><td class="muted">${date(r.at)} · ${r.size} players · ${r.months} months</td></tr>`).join('')}</tbody>
      </table></div>${climb}`;
  }
  async function initLeaderboard() {
    const out = document.getElementById('boardRoot');
    const select = document.getElementById('careerFilter');
    const url = (window.CubConfig || {}).sheetUrl;
    if (!url) { localBoard(out); return; }
    document.getElementById('boardFilter').hidden = false;
    select.innerHTML = '<option value="">All careers</option>' + C.careers.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('');
    const careerTitle = (id) => (C.careers.find((c) => c.id === id) || {}).title || id;
    let playerId = '';
    try { playerId = (JSON.parse(localStorage.getItem('cublife.player')) || {}).id || ''; } catch (e) { /* no saved player */ }
    async function load() {
      out.innerHTML = '<p class="muted" aria-live="polite">Loading the leaderboard…</p>';
      try {
        const res = await fetch(`${url}?action=board&career=${encodeURIComponent(select.value)}&player=${encodeURIComponent(playerId)}`);
        const d = await res.json();
        if (!d.ok) throw new Error(d.error || 'error');
        const list = d.list.slice(0, 10);
        out.innerHTML = `<dl class="board-stats">
          <div><dt>Games played</dt><dd>${d.total.toLocaleString('en-US')}</dd></div>
          <div><dt>Players</dt><dd>${d.players.toLocaleString('en-US')}</dd></div>
          </dl>
          ${list.length ? `<div class="table-wrap" role="region" aria-label="Ranked Life Scores" tabindex="0"><table>
            <thead><tr><th scope="col">Rank</th><th scope="col">Nickname</th><th scope="col" class="num">Life Score</th><th scope="col">Grade</th><th scope="col">Career</th><th scope="col">Date</th></tr></thead>
            <tbody>${list.map((r) => `<tr class="${r.isMe ? 'me' : ''}"><td>${r.rank}</td><td>${esc(r.nickname)}${r.count > 1 ? ` <span class="muted small">x${r.count}</span>` : ''}</td>
              <td class="num">${Number(r.life_score)}</td><td><span class="grade g${esc(r.grade)}">${esc(r.grade)}</span></td><td>${esc(careerTitle(r.career))}</td>
              <td class="muted">${new Date(r.finished_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td></tr>`).join('')}</tbody>
          </table></div>` : '<div class="board-state"><p>No scores yet for this view.</p><a class="btn primary" href="game/index.html">Play a year</a></div>'}
          ${d.me && d.me.rank > 10 ? `<p style="margin-top:16px">You're <b>#${d.me.rank}</b> of ${d.players.toLocaleString('en-US')} players with a best of ${Number(d.me.life_score)}.</p>` : ''}`;
      } catch (e) {
        out.innerHTML = '<div class="card"><p>Couldn\'t load the leaderboard right now.</p><button class="btn" id="retry">Try again</button></div>';
        document.getElementById('retry').addEventListener('click', load);
      }
    }
    select.addEventListener('change', load);
    load();
  }

  chrome();
  if (page === 'home') initHome();
  if (page === 'chapters') initChapters();
  if (page === 'chapter') initChapter();
    if (page === 'leaderboard') initLeaderboard();
})();
