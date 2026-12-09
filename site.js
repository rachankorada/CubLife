// CubLife website: shared header and footer, plus the page-specific parts (chapters, the card game
// on play.html, the leaderboard). Chapter text comes straight from the game's content files, so the site and the game match.
(function () {
  'use strict';
  const C = window.CubContent || {};
  const page = document.body.dataset.page;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const chapterUrl = (n) => `chapter.html?n=${n}`;

  // The CubLife wordmark from the card backs: a radical whose bar runs over the name.
  const RAD = 'M0 24h12l6.500 14L27 0h13v5h-9L21.500 48H15L8 29H0z';
  const mark = () => `<svg class="brand-rad" viewBox="0 0 40 48" aria-hidden="true"><path d="${RAD}"/></svg>`;
  const CAT_KEYS = ['earn', 'spend', 'credit', 'protect', 'grow'];
  const catOf = (n) => CAT_KEYS[(n - 1) % CAT_KEYS.length];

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
          <a class="brand" href="index.html" aria-label="CubLife home"${active === 'home' ? ' aria-current="page"' : ''}>${mark()}<span>CubLife</span></a>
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
        <div class="foot-brand"><a class="brand" href="index.html">${mark()}<span>CubLife</span></a>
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
  const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
  function timeline() {
    const list = chapterList();
    const months = Math.max(...list.map((c) => c.months[c.months.length - 1]));
    const gantt = `<figure class="gantt" data-rv aria-label="When each chapter is played">
      <div class="gantt-months" aria-hidden="true">${Array.from({ length: months }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>
      <ol>${list.map((c, i) => `<li><a href="#ch-${c.n}"><span class="gantt-name"><i>${ROMAN[i]}</i>${esc(c.name)}</span>
        <span class="gantt-track"><span class="gantt-bar" style="--s:${c.months[0] - 1};--l:${c.months.length};--d:${i * 110}ms"></span></span>
        <span class="sr">${rangeOf(c)}</span></a></li>`).join('')}</ol>
      <figcaption><span class="k"><span class="key key-bar"></span>Months in play</span><span class="k"><span class="key key-dia"></span>Chapter ends, quiz unlocks</span></figcaption>
    </figure>`;
    return `${gantt}<ol class="chrows" aria-label="The five chapters">${list.map((c, i) => `
      <li id="ch-${c.n}" data-cat="${catOf(c.n)}" data-rv><a class="chrow" href="${chapterUrl(c.n)}">
        <span class="chrow-num badge" aria-hidden="true"><svg viewBox="0 0 40 48"><path d="${RAD}"/></svg>${c.n}</span>
        <span class="chrow-main">
          <span class="chrow-range">Chapter ${c.n} &middot; ${rangeOf(c)}</span>
          <span class="chrow-title">${esc(c.name)}</span>
          <span class="chrow-goal">${esc(c.goal)}</span>
          ${c.lessons ? `<span class="chrow-lessons">${c.lessons.map((l, i) => `<span><i>${i + 1}</i>${esc(l.title)}</span>`).join('')}</span>` : ''}
        </span>
        <span class="chrow-art" aria-hidden="true"><img src="cardgame/cards/EV-${['E1', 'S1', 'C1', 'P1', 'G1'][c.n - 1]}.png" alt="" width="750" height="1050" loading="lazy"></span>
        <span class="chrow-go">Read ${arrow}</span>
      </a></li>`).join('')}</ol>`;
  }
  // Small charts for the worked examples: a stacked bar (parts of one whole) or compared bars.
  const fmt = (v, unit) => (unit === '%' ? v + '%' : v % 1 ? '$' + v.toFixed(2) : money(v));
  function chart(ch) {
    if (!ch) return '';
    if (ch.type === 'stack') {
      const total = ch.parts.reduce((a, p) => a + p.value, 0);
      return `<figure class="chart chart-stack"><figcaption>${esc(ch.title)}</figcaption>
        <div class="stack" role="img" aria-label="${esc(ch.title)}: ${ch.parts.map((p) => `${p.label} ${fmt(p.value, ch.unit)}`).join(', ')}">${ch.parts.map((p, i) => `<span class="t${i % 4}" style="--w:${(p.value / total) * 100}%;--d:${i * 120}ms"></span>`).join('')}</div>
        <ul class="legend">${ch.parts.map((p, i) => `<li class="t${i % 4}"><b>${fmt(p.value, ch.unit)}</b>${esc(p.label)}</li>`).join('')}</ul>
        ${ch.note ? `<p class="chart-note">${esc(ch.note)}</p>` : ''}</figure>`;
    }
    const max = Math.max(...ch.bars.map((b) => b.value)) || 1;
    return `<figure class="chart chart-bars"><figcaption>${esc(ch.title)}</figcaption>
      <ul>${ch.bars.map((b, i) => `<li class="t${i % 4}" style="--d:${i * 140}ms"><span class="cb-label">${esc(b.label)}</span>
        <span class="cb-track"><span class="cb-fill" style="--w:${Math.max(1.2, (b.value / max) * 100)}%">${b.inner ? `<span class="cb-inner" style="--iw:${(b.inner / b.value) * 100}%"></span>` : ''}</span></span>
        <b class="cb-val">${fmt(b.value, ch.unit)}</b></li>`).join('')}</ul>
      ${ch.note ? `<p class="chart-note">${esc(ch.note)}</p>` : ''}</figure>`;
  }
  // Paper motion: things are printed, dealt or underlined as they scroll into view. `.rv` hides the
  // start state and `.in` plays it once. Reduced motion (or no observer) shows everything at rest.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let io = null;
  function reveal(sel) {
    const els = [...document.querySelectorAll(sel)].filter((e) => !e.classList.contains('rv') && !e.classList.contains('in'));
    const show = (e) => e.classList.add('in');
    if (!('IntersectionObserver' in window) || calm) { els.forEach((e) => e.classList.add('in')); return; }
    if (!io) io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { show(en.target); io.unobserve(en.target); } }), { rootMargin: '0px 0px -7% 0px' });
    // Stagger siblings that arrive together, like cards dealt in a row.
    els.forEach((e) => { const sibs = [...e.parentElement.children].filter((x) => els.includes(x)); e.style.setProperty('--rv-i', sibs.indexOf(e)); e.classList.add('rv'); io.observe(e); });
  }
  const PAPER = '.rad, .hl, [data-rv]';
  // One written lesson: the takeaway, the full text, a worked example, something to try and where the facts came from.
  function lessonArticle(l, i) {
    return `<article class="lesson-full" id="lesson-${i + 1}">
      <p class="lesson-num"><i class="sq">${i + 1}</i>Lesson ${i + 1}</p>
      <h2>${esc(l.title)}</h2>
      <p class="lesson-takeaway">${esc(l.takeaway)}</p>
      ${l.body.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${l.example ? `<aside class="lesson-example${l.card ? ' has-card' : ''}"><div class="ex-row"><div class="ex-text"><p class="ex-kicker label">In the game</p><h3>${esc(l.example.title)}</h3><p>${esc(l.example.text)}</p></div>${l.card ? `<img class="ex-card" src="cardgame/cards/${esc(l.card)}.png" alt="" width="750" height="1050" loading="lazy">` : ''}</div>${chart(l.chart)}</aside>` : chart(l.chart)}
      ${l.tryThis ? `<p class="lesson-try"><b class="label">Try this</b> ${esc(l.tryThis)}</p>` : ''}
      ${l.sources && l.sources.length ? `<details class="lesson-sources"><summary>Sources (${l.sources.length})</summary><ul>${l.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></details>` : ''}
    </article>`;
  }
  // A life event from the game as a quick quiz: the situation and choices, with the answer behind a click.
  const GLYPH = { earn: 'M3 6h10v7H3zM6 6V4h4v2', spend: 'M2 5h12v8H2zM10 9h4', credit: 'M2 4h12v8H2zM2 7h12', protect: 'M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4z', grow: 'M2 12l4-4 3 2 5-6M11 4h3v3' };
  const glyph = (cat) => `<svg class="glyph" viewBox="0 0 16 16" aria-hidden="true"><path d="${GLYPH[cat] || ''}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const CAT_NAME = { earn: 'Earn it', spend: 'Spend & save', credit: 'Credit & debt', protect: 'Protect it', grow: 'Grow it' };
  function cardQuiz(e) {
    const why = window.CubExplain && window.CubExplain.events[e.code];
    return `<li class="quiz" data-rv data-answer="${esc(e.answer)}">
      <div class="quiz-q"><p class="quiz-code"><span><i>${esc(CAT_NAME[e.cat] || '')}${glyph(e.cat)}</i><b>${esc(e.code)}</b></span><span class="quiz-state" aria-live="polite"></span></p>
      <h3>${esc(e.title)}</h3>
      <p class="quiz-prompt">${esc(e.prompt)}</p></div>
      <div class="quiz-a"><div class="quiz-choices" role="group" aria-label="Your answer">${Object.keys(e.choices).map((k) => `<button type="button" class="quiz-opt" data-k="${k}"><b>${k}</b><span>${esc(e.choices[k])}</span></button>`).join('')}</div>
      <div class="quiz-reveal" hidden>
        <p class="quiz-answer"><b>${esc(e.answer)} wins:</b> ${esc(e.bottom)}</p>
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
        if (img.src.indexOf(c.id + '.png') < 0 && !calm) { const f = img.parentElement; f.classList.remove('swap'); void f.offsetWidth; f.classList.add('swap'); }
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
    reveal(PAPER);
  }

  // ---------- Chapters overview ----------
  function initChapters() {
    document.getElementById('timeline').innerHTML = timeline();
    reveal(PAPER);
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
      const cat = catOf(c.n);
      const cards = cardsFor(c.cat);
      const prev = chapterList().find((x) => x.n === n - 1);
      const nextCh = chapterList().find((x) => x.n === n + 1);
      const all = chapterList();
      const dots = `<nav class="ch-dots" aria-label="All chapters">${all.map((x) => `<a href="${chapterUrl(x.n)}" ${x.n === c.n ? 'aria-current="page"' : ''} title="Chapter ${x.n}: ${esc(x.name)}"><span aria-hidden="true"><i>${ROMAN[x.n - 1]}</i> ${esc(x.name)}</span><span class="sr">Chapter ${x.n}</span></a>`).join('')}</nav>`;
      const card = (x, dir) => `<a class="pager-card ${dir}" href="${chapterUrl(x.n)}"><small>${dir === 'prev' ? '← Previous' : 'Next →'} · Chapter ${x.n}</small><b>${esc(x.name)}</b><span>${esc(x.goal)}</span></a>`;
      root.innerHTML = `
      <section class="page-head band chapter-hero" data-cat="${cat}">${dots}<div class="wrap">
        <div class="ch-hero-copy">
          <div class="crumbs"><a href="chapters.html">Chapters</a> / Chapter ${c.n}</div>
          <div class="eyebrow">Chapter ${c.n} &middot; ${rangeOf(c)} of 12</div>
          <h1 class="rad">${esc(c.name)}</h1>
          <p class="lead">${esc(c.intro)}</p>
          <div class="ch-meta"><span><b>${c.lessons.length}</b> lessons</span><span><b>${cards.length}</b> quiz cards</span><span><b>${c.lessons.reduce((a, l) => a + (l.sources || []).length, 0)}</b> sources</span></div>
        </div>
        <div class="hero-cards is-two" aria-hidden="true">${cards.slice(0, 2).map((e, i) => `<span class="hc" style="--n:${i}"><img src="cardgame/cards/top/${esc(e.id)}.png" alt="" width="750" height="860"></span>`).join('')}</div>
      </div></section>
      <section class="section tight"><div class="wrap ch-layout">
        <div class="reading ch-body">${c.lessons.map((l, i) => lessonArticle(l, i)).join('')}</div>
        <aside class="ch-rail"><nav class="rail-toc" aria-label="Lessons in this chapter">
          <p class="label">In this chapter</p>
          <div class="rail-wrap"><span class="rail-progress" aria-hidden="true"><i></i></span>
          <ol>${c.lessons.map((l, i) => `<li><a href="#lesson-${i + 1}"><i>${i + 1}</i>${esc(l.title)}</a></li>`).join('')}${cards.length ? '<li><a href="#cards"><i>?</i>Test yourself with the cards</a></li>' : ''}</ol></div>
        </nav></aside>
      </div></section>
      ${cards.length ? `<section class="section tight quiz-section" id="cards" aria-labelledby="cards-h" data-cat="${cat}"><div class="wrap">
        <div class="quiz-head">
          <div><p class="eyebrow">Quiz · ${cards.length} real cards</p><h2 class="rad" id="cards-h">Test yourself with the cards</h2>
          <p class="lead">These are the ${esc(c.name)} life event cards from the game. Read the situation and tap your answer. You will see the smart move and the reason behind it.</p></div>
          <div class="quiz-scorebox"><div class="quiz-score" aria-live="polite"></div><button type="button" class="quiz-reset">Start over</button></div>
        </div>
        <ul class="quiz-list">${cards.map(cardQuiz).join('')}</ul>
      </div></section>` : ''}
      <section class="section tight"><div class="wrap">
        <nav class="pager" aria-label="Other chapters">
          ${prev ? card(prev, 'prev') : '<a class="pager-card prev" href="chapters.html"><small>← All chapters</small><b>The year at a glance</b><span>See all five chapters and their lessons.</span></a>'}
          ${nextCh ? card(nextCh, 'next') : '<a class="pager-card next is-play" href="play.html"><small>You finished the chapters →</small><b>Play CubLife</b><span>Put all five chapters to work in a 12-month game.</span></a>'}
        </nav>
      </div></section>`;
      const qs = root.querySelector('.quiz-section');
      if (qs) wireQuiz(qs);
      wireRail();
      reveal(PAPER + ', .lesson-full .chart, .lesson-takeaway, .pager-card');
      return;
    }
    document.title = `Chapter ${c.n}: ${c.name} · CubLife`;
    const lessons = C.lessons.cards.filter((l) => c.months.includes(l.m));
    const events = C.events.filter((e) => e.ch === c.n);
    const prev = C.lessons.chapters.find((x) => x.n === n - 1);
    const nextCh = C.lessons.chapters.find((x) => x.n === n + 1);
    root.innerHTML = `
      <section class="page-head band chapter-hero"><div class="wrap">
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
    const climb = `<div class="climb"><h3 class="hl">How you climb the board</h3>
      <table class="climb-table"><thead><tr><th scope="col">Part</th><th scope="col">How it is scored</th><th scope="col" class="num">Points</th></tr></thead><tbody>
      <tr><th scope="row">Savings</th><td>Saved plus invested, against 7&times; your take-home pay</td><td class="num">250</td></tr>
      <tr><th scope="row">Credit</th><td>Starts at 650. Every bill paid on time pushes it up</td><td class="num">250</td></tr>
      <tr><th scope="row">Debt</th><td>Lose 1 point for every $4 you still owe</td><td class="num">250</td></tr>
      <tr><th scope="row">Wellbeing</th><td>25 points for each point of wellbeing</td><td class="num">250</td></tr></tbody></table>
      <p class="board-note">Scores are saved only on this device: no accounts, nothing leaves your browser.</p></div>`;
    if (!rows.length) {
      out.innerHTML = `${intro}<div class="board-empty">
        <div class="podium is-ghost" aria-hidden="true">${[1, 0, 2].map((r) => `<div class="pod pod-${r + 1}" data-rv><span class="pod-av">?</span><span class="pod-step">${r + 1}</span></div>`).join('')}</div>
        <div class="board-empty-copy"><h2>No matches yet</h2><p class="muted">Finish a game of CubLife and every player’s Life Score lands here, ranked. The podium is waiting.</p>
        <a class="btn primary big" href="play.html">Play a match <span aria-hidden="true">&rarr;</span></a></div></div>${climb}`;
      return;
    }
    const top = rows.slice(0, 3);
    out.innerHTML = `${intro}<dl class="board-stats tiles three">
        <div class="tile" data-rv><dd data-count>${hist.length}</dd><dt>Matches</dt></div>
        <div class="tile" data-rv><dd data-count>${rows[0].score}</dd><dt>Best Life Score</dt></div>
        <div class="tile" data-rv><dd data-count>${Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length)}</dd><dt>Average</dt></div></dl>
      <div class="podium">${[1, 0, 2].filter((r) => top[r]).map((r) => `<div class="pod pod-${r + 1} ${medal[r]}" data-rv><span class="pod-av">${esc(initials(top[r].name))}</span><b class="pod-name">${esc(top[r].name)}</b><small>${esc(top[r].career)}</small><span class="pod-score">${top[r].score}</span><span class="pod-step">${r + 1}</span></div>`).join('')}</div>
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
    if (!url) { localBoard(out); reveal(PAPER); return; }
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
  if (page === 'about' || page === 'play') reveal(PAPER);
  if (page === 'home') initHome();
  if (page === 'chapters') initChapters();
  if (page === 'chapter') initChapter();
    if (page === 'leaderboard') initLeaderboard();
})();
