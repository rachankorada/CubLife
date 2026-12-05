// CubLife website: shared header and footer, plus the page-specific parts (chapters, the card game
// on play.html, the leaderboard). Chapter text comes straight from the game's content files, so the site and the game match.
(function () {
  'use strict';
  const C = window.CubContent || {};
  const page = document.body.dataset.page;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const CHAPTER_COLORS = ['#68c548', '#f5c542', '#8ed692', '#f0787c', '#7fb2ff'];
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
          <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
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
      footer.outerHTML = `<footer class="site-footer"><div class="wrap">
        <span>CubLife by Radicubs Finance</span>
        <a href="about.html">About the project</a>
      </div></footer>`;
    }
  }

  // ---------- Shared pieces ----------
  function timeline() {
    return `<ol class="timeline" aria-label="Year timeline">${C.lessons.chapters.map((c) => `
      <li style="--chapter-accent:${chapterColor(c.n)}"><a href="${chapterUrl(c.n)}">
        <span class="timeline-range">Months ${c.months[0]}&ndash;${c.months[c.months.length - 1]}</span>
        <h2>${esc(c.name)}</h2>
        <p>${esc(c.goal)}</p>
        <span class="timeline-arrow" aria-hidden="true">&rarr;</span>
      </a></li>`).join('')}</ol>`;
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
    // Career table: straight from the card catalog, so it matches the printed Career cards.
    const careers = document.getElementById('careerRows');
    if (careers && window.CubCards) {
      careers.innerHTML = window.CubCards.careers.map((c) => `<tr><td>${esc(c.title)}</td><td class="num">${money(c.takeHome)}</td>
        <td class="num">${money(c.studentLoan)}</td><td class="num">${money(c.startCash)}</td></tr>`).join('');
    }
  }

  // ---------- Chapters overview ----------
  function initChapters() {
    document.getElementById('timeline').innerHTML = timeline();
  }

  // ---------- One chapter ----------
  function initChapter() {
    const n = Number(new URLSearchParams(location.search).get('n'));
    const c = C.lessons.chapters.find((x) => x.n === n);
    const root = document.getElementById('chapterRoot');
    if (!c) {
      root.innerHTML = `<section class="page-head"><div class="wrap"><h1>Chapter not found</h1>
        <p><a href="chapters.html">See all five chapters</a></p></div></section>`;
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
  async function initLeaderboard() {
    const out = document.getElementById('boardRoot');
    const select = document.getElementById('careerFilter');
    const url = (window.CubConfig || {}).sheetUrl;
    if (!url) {
      out.innerHTML = '<p class="muted">This copy saves scores on your device. To see yours, open the in-game leaderboard and select &ldquo;My games.&rdquo;</p><a class="btn primary" href="game/index.html">Open CubLife</a>';
      return;
    }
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
