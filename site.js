// CubLife website: shared header and footer, plus the page-specific parts (chapters, the embedded game,
// the leaderboard). Chapter text comes straight from the game's content files, so the site and the game match.
(function () {
  'use strict';
  const C = window.CubContent || {};
  const page = document.body.dataset.page;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const CHAPTER_COLORS = ['#5DDB27', '#F5C542', '#8ED692', '#E5484D', '#7FB2FF'];
  const chapterColor = (n) => CHAPTER_COLORS[(n - 1) % CHAPTER_COLORS.length];
  const chapterUrl = (n) => `chapter.html?n=${n}`;

  // Placeholder circle mark, the same one the game uses. Swap in the official Radicubs Finance artwork.
  const mark = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="29" fill="none" stroke="#5DDB27" stroke-width="5"/>
    <path d="M14 34 L21 31 L28 46 L38 16 L50 16" fill="none" stroke="#5DDB27" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="44" cy="38" r="8" fill="#F5C542"/></svg>`;

  // ---------- Header and footer ----------
  const NAV = [
    { href: 'index.html', label: 'Home', page: 'home' },
    { href: 'chapters.html', label: 'Chapters', page: 'chapters' },
    { href: 'leaderboard.html', label: 'Leaderboard', page: 'leaderboard' },
    { href: 'about.html', label: 'About', page: 'about' },
    { href: 'play.html', label: 'Play', page: 'play', cls: 'nav-play' }
  ];
  function chrome() {
    const active = page === 'chapter' ? 'chapters' : page;
    const header = document.querySelector('[data-site-header]');
    if (header) {
      header.outerHTML = `<a class="skip" href="#main">Skip to content</a>
        <header class="site-header"><div class="wrap">
          <a class="brand" href="index.html">${mark(34)}<span>CubLife<small>by Radicubs Finance</small></span></a>
          <button class="nav-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">☰</button>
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
    }
    const footer = document.querySelector('[data-site-footer]');
    if (footer) {
      footer.outerHTML = `<footer class="site-footer"><div class="wrap">
        <div>
          <a class="brand" href="index.html">${mark(28)}<span>CubLife<small>by Radicubs Finance</small></span></a>
          <p class="small" style="margin-top:12px;max-width:420px">A free money-skills game from Radicubs Finance, a branch of Radicubs Robotics Inc. No ads, no account, nothing to install.</p>
        </div>
        <nav aria-label="Footer">${NAV.map((n) => `<a href="${n.href}">${n.label}</a>`).join('')}</nav>
      </div></footer>`;
    }
  }

  // ---------- Shared pieces ----------
  function chapterCards() {
    return C.lessons.chapters.map((c) => `
      <a class="card" href="${chapterUrl(c.n)}" style="border-top:4px solid ${chapterColor(c.n)}">
        <div class="eyebrow">Chapter ${c.n} · Months ${c.months[0]}–${c.months[c.months.length - 1]}</div>
        <h3>${esc(c.name)}</h3>
        <p class="muted small">${esc(c.topic)}</p>
        <p>${esc(c.goal)}</p>
        <span class="more">Explore chapter →</span>
      </a>`).join('');
  }
  function timeline() {
    return `<div class="timeline" role="list">${C.lessons.chapters.map((c) => `
      <a role="listitem" href="${chapterUrl(c.n)}" style="--span:${c.months.length};--c:${chapterColor(c.n)}">
        <small>Chapter ${c.n}</small><b>${esc(c.name)}</b>
        <div class="months" aria-label="Months ${c.months.join(', ')}">${c.months.map((m) => `<span>${m}</span>`).join('')}</div>
      </a>`).join('')}</div>`;
  }
  // Card titles can depend on the player's career; show a neutral version on the site.
  function eventTitle(e) {
    if (typeof e.title !== 'function') return e.title;
    try { return e.title({ career: { extraCard: 'bonus' }, careerHourly: false }); } catch (err) { return e.id; }
  }

  // ---------- Home ----------
  function initHome() {
    const grid = document.getElementById('chapterGrid');
    if (grid) grid.innerHTML = chapterCards();
    const careers = document.getElementById('careerRows');
    if (careers && window.CubEngine) {
      const E = window.CubEngine;
      careers.innerHTML = C.careers.map((c) => {
        const gross = E.careerGross(c);
        return `<tr><td>${esc(c.title)}</td><td class="num">${money(gross)}</td><td class="num">${money(E.takeHomeFor(gross))}</td>
          <td class="num">${c.loan ? money(c.loan) : '$0'}</td></tr>`;
      }).join('');
    }
  }

  // ---------- Chapters overview ----------
  function initChapters() {
    document.getElementById('timeline').innerHTML = timeline();
    document.getElementById('chapterGrid').innerHTML = chapterCards();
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
      <section class="page-head"><div class="wrap">
        <div class="crumbs"><a href="chapters.html">Chapters</a> / Chapter ${c.n}</div>
        <div class="eyebrow" style="color:${color}">Chapter ${c.n} of 5 · Months ${c.months.join(', ')}</div>
        <h1>${esc(c.name)}</h1>
        <p class="lead">${esc(c.goal)}</p>
        <dl class="meta-grid">
          <div><dt>Topic</dt><dd>${esc(c.topic)}</dd></div>
          <div><dt>Workshop</dt><dd>${esc(c.workshop || '')}</dd></div>
          <div><dt>In the game</dt><dd>Months ${c.months[0]}–${c.months[c.months.length - 1]} of 12</dd></div>
          <div><dt>Unlocks</dt><dd>${esc(c.unlocks || '')}</dd></div>
        </dl>
      </div></section>
      <section class="section tight" style="--c:${color}"><div class="wrap">
        <div class="section-head"><div class="eyebrow">Lessons</div><h2>What you'll learn</h2>
          <p class="muted">Each month in the game opens with one of these lessons. Open "Learn more" for the take-home reading.</p></div>
        <div class="grid">${lessons.map((l) => `
          <article class="lesson">
            <div class="eyebrow">Month ${l.m}</div>
            <p class="quote">${esc(l.text)}</p>
            <details><summary>Learn more</summary>${l.more.map((p) => `<p>${esc(p)}</p>`).join('')}</details>
          </article>`).join('')}
        </div>
      </div></section>
      <section class="section tight"><div class="wrap">
        <div class="section-head"><div class="eyebrow">Life events</div><h2>What can happen in this chapter</h2>
          <p class="muted">The deck has ${events.length} cards for this chapter, and each game deals a few of them. What each choice does, and which one is smartest, you find out by playing.</p></div>
        <ul class="events-list">${events.map((e) => `
          <li>${e.fixed ? `<span class="tag gold">Always in month ${e.id === 'E1' ? 1 : 11}</span><br>` : ''}${esc(eventTitle(e))}</li>`).join('')}
        </ul>
      </div></section>
      <section class="section tight"><div class="wrap">
        <div class="cta"><div><div class="eyebrow">Ready?</div><h2>Play through ${esc(c.name)}</h2>
          <p class="muted" style="margin:8px 0 0">One full year takes 10 to 12 minutes. This chapter covers months ${c.months.join(', ')}.</p></div>
          <a class="btn primary big" href="play.html">Play CubLife</a></div>
        <nav class="pager" aria-label="Other chapters" style="margin-top:28px">
          ${prev ? `<a class="btn" href="${chapterUrl(prev.n)}">← Chapter ${prev.n}: ${esc(prev.name)}</a>` : '<span></span>'}
          ${nextCh ? `<a class="btn" href="${chapterUrl(nextCh.n)}">Chapter ${nextCh.n}: ${esc(nextCh.name)} →</a>` : '<a class="btn" href="chapters.html">All chapters</a>'}
        </nav>
      </div></section>`;
  }

  // ---------- Play: embedded game and the full-screen tab ----------
  function initPlay() {
    const frame = document.getElementById('gameFrame');
    const iframe = frame.querySelector('iframe');
    const gameUrl = new URL('game/index.html', location.href).href;
    const openBtn = document.getElementById('openTab');
    const backBtn = document.getElementById('bringBack');
    const note = document.getElementById('tabNote');
    let tab = null;
    let poll = null;

    // The embedded game and the full-screen tab share one saved game, so only one runs at a time.
    function pauseEmbedded() {
      iframe.src = 'about:blank';
      frame.classList.add('is-away');
    }
    function resumeEmbedded() {
      clearInterval(poll);
      tab = null;
      iframe.src = gameUrl; // reloads from the saved game, so it picks up where the tab left off
      frame.classList.remove('is-away');
    }
    function openFullTab() {
      if (tab && !tab.closed) { tab.focus(); return; }
      tab = window.open('about:blank', '_blank');
      if (!tab) {
        // Pop-ups blocked: say so, and use the browser's full screen on this page instead.
        note.textContent = 'Your browser blocked the new tab. Allow pop-ups for this site to play in a full-screen tab.';
        note.hidden = false;
        const req = frame.requestFullscreen || frame.webkitRequestFullscreen;
        if (req) Promise.resolve(req.call(frame)).catch(() => {});
        return;
      }
      note.hidden = true;
      tab.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <title>CubLife</title>
        <link rel="icon" href="data:image/svg+xml,${encodeURIComponent(mark(64).replace('aria-hidden="true"', 'xmlns="http://www.w3.org/2000/svg"'))}">
        <style>html,body{margin:0;height:100%;background:#101215}iframe{display:block;width:100%;height:100%;border:0}</style>
        </head><body><iframe src="${gameUrl}" title="CubLife game" allow="fullscreen"></iframe></body></html>`);
      tab.document.close();
      pauseEmbedded();
      poll = setInterval(() => { if (!tab || tab.closed) resumeEmbedded(); }, 800);
    }
    openBtn.addEventListener('click', openFullTab);
    backBtn.addEventListener('click', () => { if (tab && !tab.closed) tab.close(); resumeEmbedded(); });
    iframe.src = gameUrl;
  }

  // ---------- Leaderboard ----------
  async function initLeaderboard() {
    const out = document.getElementById('boardRoot');
    const select = document.getElementById('careerFilter');
    const url = (window.CubConfig || {}).sheetUrl;
    select.innerHTML = '<option value="">All careers</option>' + C.careers.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('');
    const careerTitle = (id) => (C.careers.find((c) => c.id === id) || {}).title || id;
    let playerId = '';
    try { playerId = (JSON.parse(localStorage.getItem('cublife.player')) || {}).id || ''; } catch (e) { /* no saved player */ }
    if (!url) {
      // Not connected yet (game/config.js has no sheetUrl): see the README's Google Sheet setup.
      out.innerHTML = '<div class="card"><h3>The shared leaderboard is coming soon</h3><p class="muted">Until it opens, you can see your own games in the game itself: open the Leaderboard screen and choose "My games".</p></div>';
      select.disabled = true;
      return;
    }
    async function load() {
      out.innerHTML = '<p class="muted" aria-live="polite">Loading the leaderboard…</p>';
      try {
        const res = await fetch(`${url}?action=board&career=${encodeURIComponent(select.value)}&player=${encodeURIComponent(playerId)}`);
        const d = await res.json();
        if (!d.ok) throw new Error(d.error || 'error');
        const list = d.list.slice(0, 10);
        out.innerHTML = `<p><span class="big-num gold">${d.total.toLocaleString('en-US')}</span> <span class="muted">games played by ${d.players.toLocaleString('en-US')} players</span></p>
          ${list.length ? `<div class="table-wrap"><table>
            <thead><tr><th>#</th><th>Nickname</th><th class="num">Life Score</th><th>Grade</th><th>Career</th><th>Date</th></tr></thead>
            <tbody>${list.map((r) => `<tr class="${r.isMe ? 'me' : ''}"><td>${r.rank}</td><td>${esc(r.nickname)}${r.count > 1 ? ` <span class="muted small">x${r.count}</span>` : ''}</td>
              <td class="num">${Number(r.life_score)}</td><td><span class="grade g${esc(r.grade)}">${esc(r.grade)}</span></td><td>${esc(careerTitle(r.career))}</td>
              <td class="muted">${new Date(r.finished_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td></tr>`).join('')}</tbody>
          </table></div>` : '<p class="muted">No scores yet. Be the first: play a full year.</p>'}
          ${d.me && d.me.rank > 10 ? `<p style="margin-top:14px">You're <b>#${d.me.rank}</b> of ${d.players.toLocaleString('en-US')} players with a best of ${Number(d.me.life_score)}.</p>` : ''}`;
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
  if (page === 'play') initPlay();
  if (page === 'leaderboard') initLeaderboard();
})();
