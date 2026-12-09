// CubLife Pocket Edition: the table. Renders the match from the engine's state and legal moves,
// sends every action as a command, and saves after each accepted one. Same-device pass-and-play.
// The printed cards carry the game: the card on the left, the decision beside it (below it on phones).
(function () {
  'use strict';
  const cat = window.CubCards;
  const R = window.CubRules;
  const root = document.getElementById('cardgame');
  if (!root || !cat || !R) return;

  const KEY = 'cublife.pocket.match.v1';
  const PREFS = 'cublife.pocket.setup.v1';
  const scriptSrc = (document.currentScript && document.currentScript.src) || location.href;
  const BASE = new URL('.', scriptSrc).href; // the cardgame/ folder
  const art = (p) => BASE + p;
  // On screen we use the trimmed cards (cut line, no print bleed) built by tools/build-card-art.js.
  const cardSrc = (p) => art(String(p).replace(/^art\//, 'cards/'));
  const topSrc = (e) => art('cards/top/' + e.id + '.png');
  const money = R.money;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const defs = R.index(cat).defs;
  // Full-sentence explanations (cardgame/explain.js). The printed card wording stays as printed.
  const X = window.CubExplain || { homes: {}, careers: {}, cats: {}, events: {}, dip: '' };
  const aJob = (c) => { const t = c.title.toLowerCase(); return esc((/^[aeiou]/.test(t) ? 'an ' : 'a ') + t); };
  const para = (t, cls) => (t ? `<p class="cg-explain${cls ? ' ' + cls : ''}">${esc(t)}</p>` : '');
  const STEP = { payday: 'Get paid', budget: 'Budget it', draw: 'Live it', pick: 'Live it', reveal: 'Live it', dip: 'Live it', result: 'Live it', grow: 'Grow it' };

  let state = null;     // the saved match, or null
  let busy = false;     // blocks a second click while a command is being applied
  let stale = false;    // another tab moved this match on
  let screen = 'setup'; // setup | resume | game | broken
  let brokenReason = '';
  let ui = {};          // presentation-only choices, never saved: handoff seen, highlighted home, budget draft
  let flash = '';       // last error, shown under the controls
  let lastFocusKey = '';
  let lastEnterKey = '';
  let holding = false;  // a picked choice is showing its press before the move is sent
  let guardUntil = 0;   // ignore clicks for a moment after the screen changes
  const played = new Set(); // animations already shown, by state rev, so a re-render never replays them
  let pendingPlayed = [];
  let sheetTab = 'pads';
  let padPlayer = 0;

  // ---------- Catalog check at load ----------
  const catalogErrors = R.validateCatalog(cat);
  if (catalogErrors.length) {
    root.innerHTML = `<div class="cg-panel" role="alert"><h1>The card pack didn’t load correctly</h1><ul>${catalogErrors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
    return;
  }
  // The four card backs are on screen often: fetch them once up front.
  ['career', 'housing', 'event', 'reference'].forEach((b) => { const i = new Image(); i.src = art('cards/BACK_' + b + '.png'); });
  const preload = (src) => { const i = new Image(); i.decoding = 'async'; i.src = src; if (i.decode) i.decode().catch(() => {}); };

  // ---------- Saving ----------
  function readSave() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return { none: true }; }
    if (!raw) return { none: true };
    let data;
    try { data = JSON.parse(raw); } catch (e) { return { broken: 'The saved match is damaged and can’t be read.', raw }; }
    const problems = R.validateState(cat, data && data.state);
    if (problems.length) return { broken: problems[0], raw };
    return { state: data.state };
  }
  function writeSave(next) {
    // Two tabs: never let an older copy overwrite a newer turn.
    // While a match is open, the stored copy must still be the exact turn this tab loaded (same match, same rev).
    if (state) {
      const cur = readSave();
      if (!cur.state || cur.state.id !== state.id || cur.state.rev !== state.rev) { stale = true; return false; }
    }
    try { localStorage.setItem(KEY, JSON.stringify({ savedAt: new Date().toISOString(), state: next })); }
    catch (e) { flash = 'This browser wouldn’t save the match (storage is full or blocked). You can keep playing, but a refresh will lose it.'; }
    return true;
  }
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || screen !== 'game' || !state) return;
    const cur = readSave();
    if (!cur.state || cur.state.id !== state.id || cur.state.rev !== state.rev) { stale = true; render(); }
  });

  // ---------- Commands ----------
  function send(cmd) {
    if (busy || stale || !state) return;
    busy = true;
    const res = R.apply(cat, state, Object.assign({ rev: state.rev }, cmd));
    if (!res.ok) { flash = res.error; busy = false; render(); return; }
    if (!writeSave(res.state)) { busy = false; render(); return; }
    state = res.state;
    flash = '';
    ui = { handoff: false };
    announce(describe(cmd));
    render();
    busy = false;
  }
  function describe(cmd) {
    const p = (i) => state.players[i] ? state.players[i].name : '';
    switch (cmd.type) {
      case 'PICK_HOME': return p(cmd.player) + ' picked ' + defs[cmd.home].title + '.';
      case 'SUBMIT_BUDGET': return p(cmd.player) + '’s budget is locked in.';
      case 'DRAW': return state.phase === 'dip' ? 'Market dip: every investment lost 12%.' : 'A life event is face up.';
      case 'PICK': return p(cmd.player) + ' locked in a pick.';
      case 'REVEAL': return 'Answer revealed.';
      case 'DIP_CHOICE': return p(cmd.player) + ' chose to ' + cmd.choice + '.';
      default: return '';
    }
  }
  function announce(text) {
    const live = document.getElementById('cg-live');
    if (!live || !text) return;
    live.textContent = '';
    setTimeout(() => { live.textContent = text; }, 30);
  }

  // ---------- Pieces ----------
  function careerAlt(c) {
    return `Career card ${c.id}, ${c.title}, ${c.band}. ${money(c.gross)} gross a month, ${money(c.takeHome)} take-home, ${money(c.studentLoan)} student loan, ${money(c.startCash)} start cash. ${c.note}`;
  }
  function homeAlt(h) {
    return `Housing card ${h.id}, ${h.title}, ${h.band}. ${money(h.rent)} rent a month, ${money(h.power)} power and water, ${money(h.gas)} car gas a month, ${money(h.moveIn)} move-in cost. ${h.note}`;
  }
  // Before the reveal the alt text stops at the choices, like the reader's hand covering the bottom.
  function eventTopAlt(e) {
    return `Life event ${e.code}, ${cat.CATEGORIES[e.cat]}: ${e.title}. ${e.prompt} ` + Object.keys(e.choices).map((k) => `${k}: ${e.choices[k]}.`).join(' ');
  }
  const eventAlt = (e) => eventTopAlt(e) + ` Check mark: ${e.answer} wins: ${e.bottom}`;
  const dipAlt = () => `Life event M11, Grow it: Market dip, minus 12%. ${cat.marketDip.prompt} ${cat.marketDip.bottom}`;
  const R1_ALT = 'Reference card R1, Grow it guide. 1 Hold in a dip. Selling locks in the loss. 2 Start early. Your money grows on itself. 3 Take the match. It’s free money. Keep this card all game.';
  const R2_ALT = 'Reference card R2, Express round. 1 Get paid, 2 Budget it, 3 Live it, 4 Grow it. Play 9 months. Read Market dip in month 8.';

  // Plays a named animation once for this state rev; a re-render of the same rev shows the card still.
  function anim(name, cls) {
    const k = (state ? state.rev : 's') + ':' + name;
    if (played.has(k)) return '';
    pendingPlayed.push(k);
    return ' ' + (cls || 'cg-flip');
  }
  function cardImg(src, alt, o) {
    o = o || {};
    return `<img class="cg-art ${o.cls || ''}" src="${esc(cardSrc(src))}" alt="${esc(alt)}" width="750" height="1050" decoding="async"${o.lazy ? ' loading="lazy"' : ''}${o.style ? ` style="${o.style}"` : ''}>`;
  }
  // The reader's hand: the top of the card only. The bottom is not in the page until the reveal.
  function cardTop(e, cls) {
    return `<div class="cg-cardtop${cls || ''}"><img class="cg-art" src="${esc(topSrc(e))}" alt="${esc(eventTopAlt(e))}" width="750" height="${e.answerTop - 47}" decoding="async">
      <p class="cg-cardtop-foot" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path fill="currentColor" d="M5 7V5a3 3 0 0 1 6 0v2h1v7H4V7h1zm1.5 0h3V5a1.5 1.5 0 0 0-3 0v2z"/></svg>Answer hidden</p></div>`;
  }
  // A card with a real back. kind plays once: draw (flies off the deck and turns over), flip (turns over
  // in place) or deal (slides in from the deck and turns over). Without a kind it just sits face up.
  function flip3d(front, back, kind, delay) {
    return `<div class="cg-3d${kind ? ' is-' + kind : ''}"${delay ? ` style="--d:${delay}ms"` : ''}><div class="cg-3d-in">
      <div class="cg-3d-f">${front}</div><div class="cg-3d-b" aria-hidden="true" style="background-image:url('${esc(cardSrc(back))}')"></div></div></div>`;
  }
  const once = (name) => Boolean(anim(name, 'x'));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEAT_COL = ['#68c548', '#f5c542', '#6cb8ff', '#ff8a7a', '#c792ea', '#4fd1c5'];
  const initials = (n) => String(n).trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  function deckPile(back, count, label) {
    return `<div class="cg-deck" role="img" aria-label="${esc(label)}">${count > 1 ? '<span class="cg-deck-under" aria-hidden="true"></span>' : ''}
      ${cardImg(back, '', {})}<span class="cg-count" aria-hidden="true">${count}</span></div>`;
  }

  // A price paid for a right pick is neutral; penalties are red, gains green. Items are a list so they read separately.
  function changesHtml(list, rightPick) {
    if (!list || !list.length) return '<span class="muted">No change</span>';
    return '<ul class="cg-chgs">' + list.map((c) => {
      const bad = c.amt < 0 || c.k === 'pay' || (c.k === 'debt' && c.amt > 0);
      return `<li class="cg-chg ${!c.amt ? 'neu' : bad ? (rightPick && c.k === 'pay' ? 'neu' : 'neg') : 'pos'}">${esc(c.text)}</li>`;
    }).join('') + '</ul>';
  }
  const nameOf = (i) => esc(state.players[i].name);
  const sgn = (n) => String(n).replace('-', '−');
  const choiceBtn = (cmd, k, label, extra) => `<button class="btn cg-choice" data-cmd="${cmd}" data-choice="${k}"${extra || ''}><b>${esc(k.length === 1 ? k : k[0].toUpperCase() + k.slice(1))}</b><span>${esc(label)}</span></button>`;

  // ---------- Top of the table: where we are, and the seats ----------
  // "3, 6 and 9" in an Express round, "3, 6, 9 and 12" in a full year.
  const growList = () => { const m = cat.rules.growMonths.filter((x) => x <= state.months); return m.length > 1 ? m.slice(0, -1).join(', ') + ' and ' + m[m.length - 1] : String(m[0]); };
  function eyebrow() {
    if (state.phase === 'deal' || state.phase === 'housing') return `Set up · ${state.mode === 'express' ? 'Express · 9 months' : 'Full year · 12 months'}`;
    if (state.phase === 'end') return `Match over · ${state.months} months played`;
    return `Month ${state.month} of ${state.months} · ${STEP[state.phase]}<span class="cg-eb-deck"> · ${state.zones.eventDeck.length} in the deck</span>`;
  }
  function seatState(i) {
    const s = state, pos = s.order.indexOf(i);
    switch (s.phase) {
      case 'housing': return s.players[i].home ? ['has a home', ''] : pos === s.turn ? ['picking', 'on'] : ['waiting', ''];
      case 'budget': return pos < s.turn ? ['budget done', 'done'] : pos === s.turn ? ['budgeting', 'on'] : ['waiting', ''];
      case 'pick': case 'reveal':
        if (i === s.reader) return ['reader, sitting out', 'reader'];
        if (s.phase === 'reveal' || pos < s.turn) return ['picked', 'done'];
        return pos === s.turn ? ['picking', 'on'] : ['waiting', ''];
      case 'dip': return pos < s.turn ? ['decided', 'done'] : pos === s.turn ? ['deciding', 'on'] : ['waiting', ''];
      case 'draw': return i === s.reader ? ['reader', 'on'] : ['', ''];
      default: return i === s.reader && s.month ? ['reader', 'reader'] : ['', ''];
    }
  }
  function seatSummary() {
    const s = state, n = s.order.length, next = s.order[s.turn];
    const nextName = next != null && s.players[next] ? nameOf(next) : '';
    switch (s.phase) {
      case 'housing': return `${nextName} picks next · lowest take-home first`;
      case 'budget': return `${s.turn} of ${n} budgets done · ${nextName} next`;
      case 'pick': return `${s.turn} of ${n} picked · ${nextName} next · ${nameOf(s.reader)} sits out`;
      case 'reveal': return `Everyone has picked · ${nameOf(s.reader)} reveals`;
      case 'dip': return `${s.turn} of ${n} decided · ${nextName} next`;
      default: return `Reader: ${nameOf(s.reader)}`;
    }
  }
  // A row of dots for the months of the year: done, this month, still to come. The dip month is marked.
  function monthTrack() {
    if (!state || !state.month) return '';
    return `<ol class="cg-months" aria-label="Month ${state.month} of ${state.months}">${Array.from({ length: state.months }, (x, i) => {
      const m = i + 1;
      return `<li class="${m < state.month || state.phase === 'end' ? 'is-done' : m === state.month ? 'is-now' : ''}${m === state.dipMonth ? ' is-dip' : ''}" title="Month ${m}${m === state.dipMonth ? ': Market dip' : ''}"><span>${m}</span></li>`;
    }).join('')}</ol>`;
  }
  // Big seat tokens for the pick: who has picked (a face-down card), who is picking and who is waiting.
  function pickBoard() {
    const s = state;
    return `<ul class="cg-pickboard" aria-label="Picks so far">${s.players.map((p, i) => {
      if (i === s.reader) return `<li class="is-reader" style="--seat:${SEAT_COL[i % SEAT_COL.length]}"><span class="cg-pb-av">${esc(initials(p.name))}</span><b>${esc(p.name)}</b><small>Reader, sits out</small></li>`;
      const pos = s.order.indexOf(i);
      const st = s.phase === 'reveal' || pos < s.turn ? 'done' : pos === s.turn ? 'on' : 'wait';
      return `<li class="is-${st}" style="--seat:${SEAT_COL[i % SEAT_COL.length]}"><span class="cg-pb-av">${esc(initials(p.name))}<i class="cg-pb-card" aria-hidden="true"></i></span><b>${esc(p.name)}</b><small>${st === 'done' ? 'Picked, face down' : st === 'on' ? 'Picking now' : 'Waiting'}</small></li>`;
    }).join('')}</ul>`;
  }
  function seats() {
    if (state.phase === 'deal' || state.phase === 'end') return '';
    return `<ul class="cg-seats" aria-label="Seats, in turn order going left">${state.players.map((p, i) => {
      const [txt, cls] = seatState(i);
      return `<li class="cg-seat ${cls}" style="--seat:${SEAT_COL[i % SEAT_COL.length]}"${cls === 'on' ? ' aria-current="true"' : ''}><span class="cg-av" aria-hidden="true">${esc(initials(p.name))}${i === state.reader && state.month ? '<i>R</i>' : ''}</span>
        <span class="cg-seat-t"><b>${esc(p.name)}</b>${txt ? `<span>${txt}</span>` : ''}${p.debt ? `<span class="cg-seat-debt">${money(p.debt)} debt</span>` : ''}</span></li>`;
    }).join('')}</ul><p class="cg-seats-sum">${seatSummary()}</p>`;
  }
  const stage = (card, side) => `<div class="cg-stage"><div class="cg-card cg-tilt">${card}</div><div class="cg-side">${side}</div></div>`;

  // ---------- Screens ----------
  const fan = () => `<div class="cg-setup-fan" aria-hidden="true">${['BACK_career', 'BACK_housing', 'BACK_event'].map((b) => `<img src="${esc(art('cards/' + b + '.png'))}" alt="" width="750" height="1050">`).join('')}</div>`;
  function setupScreen() {
    let prefs = {};
    try { prefs = JSON.parse(localStorage.getItem(PREFS)) || {}; } catch (e) { prefs = {}; }
    const count = ui.count || prefs.count || 3;
    const names = ui.names || prefs.names || [];
    const mode = ui.mode || prefs.mode || 'full';
    return `<div class="cg-panel cg-setup">
      ${fan()}
      <h1 class="cg-h rad" tabindex="-1">Set up your table</h1>
      <p class="muted">Pass one device around the table. The game deals the cards, keeps every Score Pad and runs the bank.</p>
      <form id="cg-setup" novalidate>
        <fieldset><legend>Players</legend><div class="cg-seg">${[2, 3, 4, 5, 6].map((n) => `<label><input type="radio" name="count" value="${n}"${n === count ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
        <fieldset><legend>Names <span class="muted small">(in seat order, going left)</span></legend><div class="cg-names">
          ${Array.from({ length: count }, (x, i) => `<label><span class="sr">Player ${i + 1} name</span><input name="n${i}" maxlength="20" autocomplete="off" placeholder="Player ${i + 1}" value="${esc(names[i] || '')}"></label>`).join('')}
        </div></fieldset>
        <fieldset><legend>Length</legend><div class="cg-seg wide">
          <label><input type="radio" name="mode" value="full"${mode === 'full' ? ' checked' : ''}><span>Full year<small>12 months</small></span></label>
          <label><input type="radio" name="mode" value="express"${mode === 'express' ? ' checked' : ''}><span>Express round<small>9 months</small></span></label>
        </div></fieldset>
        ${flash ? `<p class="cg-error" role="alert">${esc(flash)}</p>` : ''}
        <button class="btn primary big" type="submit">Deal the careers</button>
      </form>
      <p class="small muted">New to CubLife? <a href="index.html#rules">Read the Quick-Start Guide</a></p>
    </div>`;
  }

  function resumeScreen() {
    const s = state;
    const where = s.phase === 'end' ? 'Finished' : (s.month ? `Month ${s.month} of ${s.months}, ${STEP[s.phase]}` : 'Setting up');
    return `<div class="cg-panel cg-resume">
      ${fan()}
      <h1 class="cg-h rad" tabindex="-1">Your match is saved</h1>
      <p><b>${s.players.map((p) => esc(p.name)).join(', ')}</b></p>
      <p class="muted">${where} · ${s.mode === 'express' ? 'Express round' : 'Full year'}</p>
      ${ui.confirmNew ? `<div class="cg-confirm" role="group" aria-labelledby="cg-confirm-q">
          <p id="cg-confirm-q" tabindex="-1"><b>Start a new match?</b> ${s.phase === 'end' ? 'The finished match will be cleared.' : 'This unfinished match will be erased and can’t be brought back.'}</p>
          <div class="btn-row"><button class="btn primary" data-act="new-no">Keep this match</button><button class="btn danger" data-act="new-yes">Yes, erase it and start new</button></div>
        </div>`
        : `<div class="btn-row"><button class="btn primary big" data-act="continue">${s.phase === 'end' ? 'See the final scores' : 'Continue'}</button><button class="btn" data-act="new">Start new</button></div>`}
    </div>`;
  }

  function brokenScreen() {
    return `<div class="cg-panel" role="alert">
      <h1 class="cg-h" tabindex="-1">We couldn’t open your saved match</h1>
      <p>${esc(brokenReason)}</p>
      <p class="muted">A copy was kept in this browser in case you need it. Starting a new match won’t affect the online year simulator or its saves.</p>
      <button class="btn primary" data-act="reset-broken">Start a new match</button>
    </div>`;
  }

  function dealScreen() {
    const left = state.zones.careerDeck.length;
    return `<div class="cg-deal">
        <figure class="cg-deal-deck">${deckPile('art/BACK_career.png', left, `Career deck, ${left} cards left face down`)}<figcaption class="small muted">${left} careers left in the deck</figcaption></figure>
        <div class="cg-hand">${state.players.map((p, i) => {
          const c = defs[p.career];
          return `<figure class="cg-dealt">${flip3d(cardImg(c.art, careerAlt(c)), 'art/BACK_career.png', once('deal' + i) ? 'deal' : '', 200 + i * 220)}
            <figcaption><b>${esc(p.name)} is ${aJob(c)}</b>
              <span class="cg-explain">${esc(X.careers[c.id] || '')}</span>
              <span class="cg-explain">The job pays ${money(c.gross)} a month before taxes, and ${esc(p.name)} takes home ${money(c.takeHome)} after taxes${c.studentLoan ? `. A ${money(c.studentLoan)} student loan payment comes out of that every month` : ''}. ${esc(p.name)} starts the game with ${money(c.startCash)} in cash.</span></figcaption></figure>`;
        }).join('')}</div>
      </div>
      <div class="cg-go"><button class="btn primary big" data-cmd="CONFIRM_DEAL">Pick homes</button><span class="small muted">The player who takes home the least money picks a home first, so they get the widest choice.</span></div>`;
  }

  function housingPreview(L) {
    const p = state.players[L.player];
    const c = defs[p.career];
    const sel = L.homes.includes(ui.home) ? defs[ui.home] : null;
    const who = `<p class="cg-preview-who">${esc(p.name)} · ${esc(c.title)}</p>`;
    if (!sel) {
      return `<div class="cg-preview">${who}
        <h3>Choose a home</h3>
        <p class="cg-explain">As ${aJob(c)}, ${esc(p.name)} takes home ${money(c.takeHome)} every month after taxes${c.studentLoan ? `, and ${money(c.studentLoan)} of that goes to a student loan payment` : ''}. ${esc(p.name)} also starts the game with ${money(c.startCash)} in cash, which is what pays the cost of moving in.</p>
        <p class="cg-explain">Tap any Housing card to see what living there is like, what it costs every month, and how much money would be left over to save, spend, pay off debt or invest.</p>
        ${eq([['Take-home pay', money(c.takeHome) + ' a month'], ['Starting cash', money(c.startCash)], c.studentLoan && ['Student loan', money(c.studentLoan) + ' a month']])}</div>`;
    }
    const bills = sel.rent + sel.power + sel.gas + c.studentLoan;
    const share = Math.round(bills / c.takeHome * 100);
    const debt = Math.max(0, sel.moveIn - c.startCash);
    return `<div class="cg-preview" aria-live="polite">${who}
      <h3>${esc(sel.title)} <span class="tag">${esc(sel.band)}</span></h3>
      <p class="cg-big"><b>${money(c.takeHome - bills)}</b><span>left to split each month</span></p>
      <button class="btn primary big" data-cmd="PICK_HOME" data-home="${sel.id}">${esc(p.name)} takes ${esc(sel.title)}</button>
      ${eq([['Take-home', money(c.takeHome)], ['Rent', '−' + money(sel.rent)], ['Power &amp; water', '−' + money(sel.power)], ['Car gas', '−' + money(sel.gas)],
        c.studentLoan && ['Student loan', '−' + money(c.studentLoan)]])}
      <p class="cg-share${share > 40 ? ' bad' : ''}"><span class="cg-sbar" aria-hidden="true"><i style="width:${Math.min(100, share)}%"></i><b style="left:40%"></b></span>
        <span>Bills take <b>${share}%</b> of take-home pay. ${share > 40 ? 'Over the 40% line: that costs 1 wellbeing every month.' : 'Under the 40% line, so no wellbeing lost.'}</span></p>
      ${eq([['Move-in cost', money(sel.moveIn)], debt ? ['Goes on debt', `<span class="neg">${money(debt)}</span>`] : ['Cash left after moving in', money(c.startCash - sel.moveIn)], ['Starting wellbeing', sel.wellbeing]])}
      <details class="cg-more"><summary>What living here is like</summary>
      ${para((X.homes[sel.id] || {}).life)}
      ${para((X.homes[sel.id] || {}).trade)}
      <p class="cg-explain">Every month, rent, power and water, car gas${c.studentLoan ? ' and the student loan' : ''} come out of ${esc(p.name)}’s paycheck automatically. What is left, ${money(c.takeHome - bills)}, is the money ${esc(p.name)} gets to split between saving, spending, paying off debt and investing.</p>
      <p class="cg-explain">${sel.moveIn === 0 ? `There is nothing to pay to move in, so ${esc(p.name)} keeps all ${money(c.startCash)} of starting cash.`
        : debt ? `Moving in costs ${money(sel.moveIn)} up front, but ${esc(p.name)} only has ${money(c.startCash)}. The missing ${money(debt)} goes on debt, and debt grows by 2% every month until it is paid off, so ${esc(p.name)} would start the game already owing money.`
        : `Moving in costs ${money(sel.moveIn)} up front, which ${esc(p.name)} can pay from starting cash, leaving ${money(c.startCash - sel.moveIn)} to begin the first month with.`}</p>
      </details>
    </div>`;
  }
  function housingScreen(L) {
    return `<div class="cg-housing">
        <fieldset class="cg-homes"><legend class="sr">Housing cards still on the table</legend>
        ${L.homes.map((id) => { const h = defs[id]; return `<label class="cg-home${ui.home === id ? ' is-up' : ''}"><input class="sr" type="radio" name="home" value="${id}"${ui.home === id ? ' checked' : ''}>
          ${cardImg(h.art, homeAlt(h))}
          <span class="cg-home-cap"><span>${esc(h.title)}</span> <span>${money(h.rent)} rent a month</span> <span>${h.moveIn ? money(h.moveIn) + ' to move in' : 'Nothing to move in'}</span></span></label>`; }).join('')}
        </fieldset>
        ${housingPreview(L)}
      </div>`;
  }

  // A player's panel: name, one big number, then the small print.
  const tile = (i, big, bigLabel, body, cls, tag) => `<section class="cg-tile${cls ? ' ' + cls : ''}"><h3>${nameOf(i)}${tag || ''}</h3>` +
    (big != null ? `<p class="cg-big"><b>${big}</b><span>${bigLabel}</span></p>` : '') + body + '</section>';
  // One ruled table for the whole table of players, laid out like the printed Score Pad.
  const ledger = (cap, cols, rows) => `<div class="cg-ledger-wrap"><table class="cg-ledger"><caption>${cap}</caption><thead><tr><th scope="col">Player</th>${cols.map((c) => `<th scope="col" class="num">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr${row.cls ? ` class="${row.cls}"` : ''}><th scope="row">${row.name}</th>${row.cells.map((c, k) => `<td class="num${k === row.cells.length - 1 ? ' is-key' : ''}" data-label="${cols[k]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const eq = (rows) => '<dl class="cg-eq">' + rows.filter(Boolean).map((r) => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('') + '</dl>';

  function paydayScreen() {
    const rows = state.last.rows;
    return `<p class="cg-sub">It is payday. Each player’s rent and bills are paid automatically out of their paycheck, along with any monthly plans they signed up for. Whatever is left over, plus any cash they did not spend last month, is theirs to split up in the next step.</p>
      ${ledger('Payday, month ' + state.month, ['Take-home', 'Bills', 'Plans and auto', state.month === 1 ? 'Cash on hand' : 'Leftover cash', 'To split'], rows.map((r) => ({
        name: nameOf(r.p),
        cells: [money(r.takeHome), '−' + money(r.bills), (r.plans || r.autoInvest || r.autoSave) ? '−' + money((r.plans || 0) + (r.autoInvest || 0) + (r.autoSave || 0)) : '<span class="muted">–</span>', r.leftover ? '+' + money(r.leftover) : '<span class="muted">–</span>', money(r.toSplit)]
      })))}
      ${rows.filter((r) => r.changes.length).map((r) => `<div class="cg-ledger-note"><b>${nameOf(r.p)}</b>${changesHtml(r.changes)}</div>`).join('')}
      <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">Budget it</button></div>`;
  }

  function budgetScreen(L) {
    const p = state.players[L.player];
    const d = ui.budget || {};
    const v = (k) => (d[k] == null ? '' : d[k]);
    const amounts = {};
    PILES.forEach((k) => { amounts[k] = Number(d[k]) || 0; });
    const over40 = R.billsOf(cat, p) > cat.rules.billsShare * R.takeHomeOf(cat, p);
    const field = (k, label, help, off) => `<label class="cg-pile cg-pile-${k}${off ? ' is-off' : ''}" data-pile="${k}"><span class="cg-pile-l"><i aria-hidden="true"></i>${label}</span>
      <span class="cg-stack" aria-hidden="true"></span>${off ? '' : `<button type="button" class="cg-pile-clear" data-act="pile-clear" data-pile="${k}" aria-label="Take all the money back out of ${label}">Clear</button>`}
      <span class="cg-money"><span aria-hidden="true">$</span><input inputmode="numeric" pattern="[0-9]*" name="${k}" value="${off ? '' : esc(v(k))}" placeholder="0" aria-describedby="h-${k}"${off ? ' readonly aria-disabled="true" tabindex="-1"' : ''}></span>
      <small id="h-${k}">${help}</small></label>`;
    const next = state.order.length - state.turn - 1 ? 'Then pass to ' + state.order.slice(state.turn + 1).map(nameOf).join(', ') + '.' : 'Last budget this month.';
    return `<form id="cg-budget" class="cg-budget" novalidate>
        <div class="cg-split">
          <div class="cg-split-top">
            <div><span class="cg-split-k">To split</span><b class="cg-split-v">${money(L.total)}</b></div>
            <div class="cg-split-left"><span class="cg-split-k">Left to place</span><b class="cg-split-v" id="cg-left" aria-live="polite"></b></div>
          </div>
          <div class="cg-meter" aria-hidden="true">${PILES.map((k) => `<span class="m-${k}"><b>${{ save: 'Save', spend: 'Spend', debt: 'Debt', invest: 'Invest' }[k]}</b></span>`).join('')}</div>
          ${over40 ? '<p class="cg-note">Your rent and bills are more than 40% of your take-home pay, so money is tight and you lose 1 wellbeing this month.</p>' : ''}
        </div>
        <div class="cg-tray" role="group" aria-labelledby="cg-tray-k">
          <p id="cg-tray-k" class="cg-tray-k"><b>Deal out your money.</b> Drag a bill onto one of the four piles below, or tap a bill and then tap a pile. Each bill adds that much to the pile, and you can also type exact amounts into the boxes.</p>
          <div class="cg-chips">${BILLS.filter((a) => a <= Math.max(10, L.total)).map((a) => `<button type="button" class="cg-chip b-${a}" data-act="chip" data-amt="${a}" aria-pressed="false" aria-label="${money(a)} bill"><span class="cg-chip-in"><small>CubLife</small><b>${money(a)}</b></span></button>`).join('')}</div>
        </div>
        <div class="cg-piles">
          ${field('save', 'Save', 'This money goes into your savings account. Savings pay for surprise costs so you do not have to borrow, and they count toward your Life Score.')}
          ${field('spend', 'Spend', 'This is your cash for the month, used to pay for anything the life event cards cost. Whatever you do not spend carries over to next month. <b>If you put $0 here, you lose 1 wellbeing, because a month with no fun at all is hard.</b>')}
          ${field('debt', 'Pay debt', L.maxDebt ? 'You owe ' + money(L.maxDebt) + '. Debt grows by 2% every month, so paying it down early saves you money and raises your Life Score.' : 'You do not owe anything right now, so there is no debt to pay.', !L.maxDebt)}
          ${field('invest', 'Invest', `Invested money grows by 2% in months ${growList()}. It can also drop when the market dips, so it works best for money you will not need soon.`)}
        </div>
        ${flash ? `<p class="cg-error" role="alert">${esc(flash)}</p>` : ''}
        <div class="cg-budget-go"><button class="btn primary big" type="submit">Lock in ${esc(p.name)}’s split</button>
          <button class="btn" type="button" data-act="rest-save">Put the rest in Save</button><span class="small muted">${next}</span></div>
        <p class="cg-now small"><span>${esc(p.name)} now</span> Cash ${money(p.cash)} · Saved ${money(p.saved)} · Invested ${money(p.invested)} · Debt ${money(p.debt)} · Credit ${p.credit} · Wellbeing ${sgn(p.wellbeing)}</p>
      </form>`;
  }
  const PILES = ['save', 'spend', 'debt', 'invest'];
  // The live part of the budget: what's left, and the meter of the four piles against the total.
  function updateBudget(b) {
    const L = R.legal(cat, state);
    const el = document.getElementById('cg-left');
    if (!el || L.type !== 'SUBMIT_BUDGET') return;
    const val = (k) => (Number.isFinite(b[k]) ? b[k] : 0);
    const placed = PILES.reduce((s, k) => s + val(k), 0);
    const left = L.total - placed;
    const debtBad = val('debt') > L.maxDebt;
    el.textContent = debtBad ? (L.maxDebt ? 'Too much on debt' : 'No debt to pay') : left === 0 ? 'All placed' : left > 0 ? money(left) : money(-left) + ' too much';
    el.title = leftText(left, val('debt'), L.maxDebt);
    el.parentNode.className = 'cg-split-left' + (debtBad || left < 0 ? ' bad' : left === 0 ? ' ok' : '');
    const base = Math.max(L.total, placed, 1);
    PILES.forEach((k) => { const s = root.querySelector('.cg-meter .m-' + k); if (s) s.style.width = (val(k) / base * 100) + '%'; });
    // Each pile shows a stack of bills that grows with its share of the money (up to 12 notes).
    PILES.forEach((k) => {
      const st = root.querySelector(`.cg-pile[data-pile="${k}"] .cg-stack`);
      if (!st) return;
      const n = val(k) > 0 ? Math.max(1, Math.min(12, Math.round(val(k) / Math.max(L.total, 1) * 12))) : 0;
      while (st.children.length < n) { const i = document.createElement('i'); i.style.setProperty('--i', st.children.length); i.className = 'is-new' + (lastBill[k] ? ' b-' + lastBill[k] : ''); st.appendChild(i); }
      delete lastBill[k];
      while (st.children.length > n) st.lastChild.remove();
      const total = st.closest('.cg-pile').querySelector('.cg-pile-clear');
      if (total) total.hidden = !val(k);
    });
    const tray = root.querySelector('.cg-tray');
    if (tray) tray.classList.toggle('is-empty', left <= 0);
  }

  // ---------- Dealing money onto the piles ----------
  const BILLS = [1000, 500, 100, 50, 10];
  let selBill = 0;      // a bill picked up by tapping, waiting for a pile to be tapped
  const lastBill = {};  // pile -> denomination of the bill just dropped there, so its note keeps that colour
  let dragging = null;  // { amt, ghost, x0, y0, moved, chip }
  let skipClick = false;
  function pickBill(chip) {
    const amt = chip && selBill !== Number(chip.dataset.amt) ? Number(chip.dataset.amt) : 0;
    selBill = amt;
    root.querySelectorAll('.cg-chip').forEach((c) => { const on = Number(c.dataset.amt) === amt; c.classList.toggle('is-sel', on); c.setAttribute('aria-pressed', on); });
    const b = root.querySelector('.cg-budget');
    if (b) b.classList.toggle('is-aiming', Boolean(amt));
  }
  function plus(pile, text, bad) {
    if (calm()) return;
    const s = document.createElement('span');
    s.className = 'cg-plus' + (bad ? ' bad' : '');
    s.setAttribute('aria-hidden', 'true');
    s.textContent = text;
    pile.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }
  // A bill flies from where it was dropped (or from the tray) into the pile's stack.
  function flyBill(fromRect, pile, amt) {
    if (calm() || !fromRect) return;
    const st = pile.querySelector('.cg-stack');
    const to = (st || pile).getBoundingClientRect();
    const g = document.createElement('span');
    g.className = 'cg-chip cg-fly b-' + (BILLS.includes(amt) ? amt : 10);
    g.innerHTML = `<span class="cg-chip-in"><small>CubLife</small><b>${money(amt)}</b></span>`;
    g.style.left = fromRect.left + 'px';
    g.style.top = fromRect.top + 'px';
    document.body.appendChild(g);
    const dx = to.left + to.width / 2 - (fromRect.left + fromRect.width / 2), dy = to.top + to.height / 2 - (fromRect.top + fromRect.height / 2);
    const a = g.animate([
      { transform: 'translate(0,0) rotate(-6deg) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 40}px) rotate(8deg) scale(.9)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) rotate(0) scale(.45)`, opacity: 0.2 }
    ], { duration: 480, easing: 'cubic-bezier(.3,.6,.3,1)' });
    a.onfinish = () => g.remove();
  }
  // Adds up to `amt` to a pile, never more than is left to place (or owed, for debt).
  function addToPile(k, amt, fromRect) {
    const L = R.legal(cat, state);
    const f = document.getElementById('cg-budget');
    if (!f || L.type !== 'SUBMIT_BUDGET') return;
    const pile = root.querySelector(`.cg-pile[data-pile="${k}"]`);
    const inp = f.elements[k];
    if (!pile || inp.readOnly) { if (pile) plus(pile, 'No debt to pay', true); return; }
    const b = readBudget();
    const val = (x) => (Number.isFinite(b[x]) ? b[x] : 0);
    const left = L.total - PILES.reduce((s, x) => s + val(x), 0);
    let add = Math.min(amt, left);
    if (k === 'debt') add = Math.min(add, L.maxDebt - val('debt'));
    if (add <= 0) {
      plus(pile, left <= 0 ? 'Nothing left to place' : 'Debt is fully paid', true);
      if (!calm()) { pile.classList.remove('is-no'); void pile.offsetWidth; pile.classList.add('is-no'); }
      return;
    }
    inp.value = String(val(k) + add);
    lastBill[k] = BILLS.find((x) => x <= add) || 10;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    flyBill(fromRect, pile, add);
    setTimeout(() => {
      plus(pile, '+' + money(add));
      if (!calm()) { pile.classList.remove('is-hit'); void pile.offsetWidth; pile.classList.add('is-hit'); }
    }, calm() ? 0 : 380);
    if (add === left) setTimeout(() => { const t = root.querySelector('.cg-split-left'); if (t && !calm()) { t.classList.add('is-done'); } }, 420);
  }
  function pileAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.closest('.cg-pile');
  }
  root.addEventListener('pointerdown', (ev) => {
    const chip = ev.target.closest('.cg-chip');
    if (!chip || ev.button > 0) return;
    dragging = { amt: Number(chip.dataset.amt), chip, x0: ev.clientX, y0: ev.clientY, moved: false, ghost: null };
  });
  window.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    const d = dragging;
    if (!d.moved && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 6) return;
    if (!d.moved) {
      d.moved = true;
      const r = d.chip.getBoundingClientRect();
      d.dx = d.x0 - r.left; d.dy = d.y0 - r.top;
      d.ghost = d.chip.cloneNode(true);
      d.ghost.classList.add('cg-ghost');
      d.ghost.classList.remove('is-sel');
      d.ghost.removeAttribute('data-act');
      document.body.appendChild(d.ghost);
      d.chip.classList.add('is-lifted');
      root.querySelector('.cg-budget').classList.add('is-dragging');
    }
    ev.preventDefault();
    d.ghost.style.left = (ev.clientX - d.dx) + 'px';
    d.ghost.style.top = (ev.clientY - d.dy) + 'px';
    const over = pileAt(ev.clientX, ev.clientY);
    root.querySelectorAll('.cg-pile').forEach((p) => p.classList.toggle('is-over', p === over));
  }, { passive: false });
  window.addEventListener('pointerup', (ev) => {
    const d = dragging;
    dragging = null;
    if (!d || !d.moved) return;
    skipClick = true;
    setTimeout(() => { skipClick = false; }, 50);
    const over = pileAt(ev.clientX, ev.clientY);
    const rect = d.ghost.getBoundingClientRect();
    d.ghost.remove();
    d.chip.classList.remove('is-lifted');
    root.querySelectorAll('.cg-pile').forEach((p) => p.classList.remove('is-over'));
    const b = root.querySelector('.cg-budget');
    if (b) b.classList.remove('is-dragging');
    if (over) addToPile(over.dataset.pile, d.amt, rect);
  });
  window.addEventListener('pointercancel', () => {
    if (!dragging) return;
    if (dragging.ghost) dragging.ghost.remove();
    dragging.chip.classList.remove('is-lifted');
    root.querySelectorAll('.cg-pile').forEach((p) => p.classList.remove('is-over'));
    dragging = null;
  });

  // The middle of the table: face-down deck, the sat-out pile (newest on top), Market dip set aside.
  function tableCenter(withDeck) {
    const out = state.zones.eventOut;
    const top = out.length ? defs[out[out.length - 1]] : null;
    const parts = [];
    if (withDeck) parts.push(`<figure>${deckPile('art/BACK_event.png', state.zones.eventDeck.length, `Life event deck, ${state.zones.eventDeck.length} cards face down`)}<figcaption>Deck · ${state.zones.eventDeck.length}</figcaption></figure>`);
    parts.push(`<figure>${top ? `<div class="cg-deck">${out.length > 1 ? '<span class="cg-deck-under" aria-hidden="true"></span>' : ''}${cardImg(top.art, `Sat-out pile, ${out.length} cards. On top: ${top.title}.`, { lazy: true })}</div>` : '<div class="cg-slot" aria-label="Sat-out pile, empty" role="img"></div>'}<figcaption>Cards sat out: ${out.length}</figcaption></figure>`);
    if (state.zones.dipAside.length) parts.push(`<figure>${cardImg(cat.marketDip.back, `Market dip, set aside face down until month ${state.dipMonth}.`, {})}<figcaption>Market dip, back in month ${state.dipMonth}</figcaption></figure>`);
    return `<div class="cg-center">${parts.join('')}</div>`;
  }

  function drawScreen(L) {
    const reader = nameOf(L.player);
    if (!L.dip && state.zones.eventDeck[0]) preload(topSrc(defs[state.zones.eventDeck[0]]));
    if (L.dip) preload(cardSrc(cat.marketDip.art));
    const card = L.dip ? cardImg(cat.marketDip.back, `Market dip, set aside at the start, face down.`, { cls: 'cg-lift' })
      : deckPile('art/BACK_event.png', L.deck, `The life event deck, face down. ${L.deck} cards.`);
    const side = `<div class="cg-say"><p>${L.dip ? `Month ${state.dipMonth}: <b>${reader}</b>, turn over Market dip and read it to everyone. Nobody draws this month.` : `<b>${reader}</b>, draw a card and read the top and the choices out loud. You sit this card out.`}</p>
        <button class="btn primary big" data-cmd="DRAW">${L.dip ? 'Turn over Market dip' : 'Draw a life event'}</button></div>
      ${tableCenter(false)}`;
    return stage(card, side);
  }

  function pickScreen(L) {
    const e = defs[state.zones.eventCurrent[0]];
    const p = state.players[L.player];
    let panel;
    if (!ui.handoff) {
      panel = `<div class="cg-handoff"><p class="cg-handoff-k">Pass the device to</p><p class="cg-handoff-name">${esc(p.name)}</p>
        <p class="small muted">Everyone else looks away while ${esc(p.name)} picks.</p>
        <button class="btn primary big" data-act="handoff">I’m ${esc(p.name)}: show my choices</button>${pickBoard()}</div>`;
    } else {
      panel = `<div class="cg-pick cat-${e.cat}" role="group" aria-labelledby="cg-pick-q"><p id="cg-pick-q" class="cg-pick-q"><b>${esc(p.name)}</b>, pick one</p>
        ${L.choices.map((k) => choiceBtn('PICK', k, e.choices[k])).join('')}
        <p class="small muted">Your pick stays secret until everyone has picked. If you pick the right answer, you get the reward on the card. If you pick wrong, you lose 1 wellbeing, and some wrong answers cost money too.</p>
        ${para(X.cats[e.cat], 'is-cat')}</div>`;
    }
    return stage(flip3d(cardTop(e, ''), 'art/BACK_event.png', once('draw') ? 'draw' : ''), panel);
  }

  function revealScreen() {
    const e = defs[state.zones.eventCurrent[0]];
    preload(cardSrc(e.art));
    return stage(cardTop(e, ''), `<div class="cg-say"><p><b>${nameOf(state.reader)}</b>, turn the card over and read the bottom out loud.</p>
      <button class="btn primary big" data-cmd="REVEAL">Reveal the answer</button>${pickBoard()}</div>`);
  }

  function dipScreen(L) {
    const p = state.players[L.player];
    const row = state.dip.rows[L.player];
    const losses = state.dip.rows.map((r) => `<li><b>${nameOf(r.p)}</b> ${r.loss ? `lost ${money(r.loss)}` : 'had nothing invested'}${r.choice ? ` · chose to ${r.choice}` : ''}</li>`).join('');
    const card = `${flip3d(cardImg(cat.marketDip.art, dipAlt()), cat.marketDip.back, once('dip') ? 'flip' : '')}
      <figure class="cg-ref">${cardImg(cat.reference[0].art, R1_ALT, { lazy: true })}<figcaption>Your Grow it guide: 1. Hold in a dip.</figcaption></figure>`;
    return stage(card, `${para('The market just dropped, and every player’s investments lost 12% of their value. Each player now decides on their own whether to sell what is left and move it to Saved, or hold on and keep it invested.')}<ul class="cg-list">${losses}</ul>
      <div class="cg-pick cat-grow" role="group" aria-label="${esc(p.name)}: hold or sell"><p><b>${esc(p.name)}</b>, sell now or hold? You have ${money(p.invested)} invested${row.loss ? ' after the drop' : ''}.</p>
        ${choiceBtn('DIP_CHOICE', 'hold', `Keep ${money(p.invested)} invested`)}
        ${choiceBtn('DIP_CHOICE', 'sell', `Move ${money(p.invested)} to Saved`)}
      </div>`);
  }

  function resultScreen() {
    const last = state.last;
    if (last.type === 'dip') {
      return stage(cardImg(cat.marketDip.art, dipAlt()), `<ul class="cg-results">${last.rows.map((r) => `<li><h3>${nameOf(r.p)} <span class="tag">${r.choice === 'sell' ? 'Sold' : 'Held'}</span></h3>${changesHtml(r.changes)}</li>`).join('')}</ul>
        ${X.dip ? `<div class="cg-lesson"><h3>Why holding is the smart move</h3>${para(X.dip)}</div>` : ''}
        <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">Grow it</button></div>`);
    }
    const e = defs[last.card];
    return stage(flip3d(cardImg(e.art, eventAlt(e)), 'art/BACK_event.png', once('reveal') ? 'flip' : ''), `<p class="cg-say"><b>${nameOf(state.reader)}</b>, read the bottom of the card out loud to everyone.</p>
      ${X.events[e.code] ? `<div class="cg-lesson"><h3>Why ${esc(e.answer)} is the smart move</h3>${para(X.events[e.code])}</div>` : ''}
      <ul class="cg-results">${last.rows.map((r) => {
        if (r.role === 'reader') return `<li class="is-reader"><h3>${nameOf(r.p)} <span class="tag">Reader</span> <span class="muted small">sat this card out</span></h3></li>`;
        return `<li class="${r.correct ? 'is-right' : 'is-wrong'}"><h3>${nameOf(r.p)} <span class="tag ${r.correct ? 'ok' : 'bad'}">Picked ${esc(r.choice)}, ${r.correct ? 'right' : 'wrong'}</span></h3>
          ${changesHtml(r.changes, r.correct)}${r.why ? `<p class="small muted cg-why">${esc(r.why)}</p>` : ''}</li>`;
      }).join('')}</ul>
      <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">Grow it</button></div>`);
  }

  function growScreen() {
    const last = state.last;
    const lastMonth = state.month >= state.months;
    const was = (now, n, good) => (n ? `<s>${money(now - n)}</s> <b class="${good ? 'pos' : 'neg'}">${money(now)}</b>` : money(now));
    return `<p class="cg-sub">At the end of every month, any debt you still owe grows by 2%, which is how interest works.${last.growMonth ? ' <b class="cg-hi">This is a growth month,</b> so all invested money grows by 2%, and savings grow by 1% for anyone who moved to the better bank (the 4% box).' : ` Investments only grow in months ${growList()}, so they stay the same this month.`} Everyone writes this month’s numbers on their Score Pad.</p>
      ${ledger('End of month ' + state.month, ['Saved', 'Invested', 'Debt', 'Cash', 'Wellbeing', 'Credit', 'Saved and invested'], last.rows.map((r) => {
        const p = state.players[r.p];
        return { name: nameOf(r.p), cells: [was(p.saved, r.saved, true), was(p.invested, r.invested, true), was(p.debt, r.debt, false), money(p.cash), sgn(p.wellbeing), p.credit, money(p.saved + p.invested)] };
      }))}
      <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">${lastMonth ? 'See the Life Scores' : `Start month ${state.month + 1}`}</button></div>`;
  }

  function endScreen() {
    const res = state.result;
    const order = state.players.map((p, i) => i).sort((a, b) => res.scores[b].total - res.scores[a].total);
    const bar = (label, pts, how) => `<div class="cg-bar-row"><span>${label}</span><span class="cg-sbar" aria-hidden="true"><i style="width:${pts / 2.5}%"></i></span><b>${pts}</b></div>`;
    const hows = [];
    const note = (label, pts, how) => { hows.push(`<li><b>${label}:</b> ${how}</li>`); return bar(label, pts); };
    return `<p class="cg-sub">Your Life Score is out of 1,000 and is counted once, at the end. It adds up four things: how much you saved and invested, your credit score, how little debt you have left, and your wellbeing. Everyone is measured against their own starting point, so a barista can beat an app developer.</p>
      <div class="cg-tiles cg-finals">${order.map((i) => {
        const p = state.players[i];
        const sc = res.scores[i];
        const win = res.winners.includes(i);
        return tile(i, String(sc.total), 'of 1,000', `<div class="cg-bars">
            ${note('Savings', sc.parts.savings, `${esc(p.name)} saved ${money(p.saved)} and invested ${money(p.invested)}${sc.mult > 1 && p.invested > 0 ? '. Because they kept at least one month of pay in savings as a safety net, their invested money counted one and a half times' : ''}. The goal was ${money(p.goal)}, which is seven months of take-home pay.`)}
            ${note('Credit', sc.parts.credit, `${esc(p.name)}’s credit score ended at ${p.credit}. Everyone started at 650, and paying bills on time is what raises it.`)}
            ${note('Debt', sc.parts.debt, p.debt ? `${esc(p.name)} still owes ${money(p.debt)}. Every $4 of debt left at the end costs 1 point.` : `${esc(p.name)} ended the game owing nothing, so no points were lost to debt.`)}
            ${note('Wellbeing', sc.parts.wellbeing, `${esc(p.name)} finished at wellbeing ${sgn(p.wellbeing)}, and each point of wellbeing is worth 25 points.`)}
          </div><details class="cg-more"><summary>How this adds up</summary><ul class="cg-list">${hows.splice(0).join('')}</ul></details>${p.cash ? `<p class="small muted">The ${money(p.cash)} of cash ${esc(p.name)} still had on hand does not count, because cash in your pocket is not saved.</p>` : ''}`, win ? 'win' : '', win ? ' <span class="tag ok">Winner</span>' : '');
      }).join('')}</div>
      <div class="cg-go"><button class="btn primary big" data-act="again">Play again</button><a class="btn" href="leaderboard.html">See the leaderboard</a><a class="btn" href="index.html">Home</a></div>`;
  }

  // Every finished match goes into a small local history that the Leaderboard page reads. Saved once per match.
  function saveHistory() {
    try {
      const H = 'cublife.pocket.history.v1';
      const hist = JSON.parse(localStorage.getItem(H) || '[]');
      const sig = state.months + '|' + state.players.map((p) => p.career + p.home).join(',') + '|' + state.players.map((p, i) => p.name + ':' + state.result.scores[i].total).join('|');
      if (hist.some((m) => m.sig === sig)) return;
      hist.push({ sig, at: new Date().toISOString(), months: state.months, players: state.players.map((p, i) => ({
        name: p.name, career: (defs[p.career] || {}).title || '', score: state.result.scores[i].total, win: state.result.winners.includes(i) })) });
      localStorage.setItem(H, JSON.stringify(hist.slice(-60)));
    } catch (e) { /* storage is optional */ }
  }
  function heading() {
    const s = state;
    switch (s.phase) {
      case 'deal': return 'Everyone draws a Career card';
      case 'housing': return `${nameOf(R.legal(cat, s).player)} picks a home`;
      case 'payday': return `Month ${s.month}: get paid`;
      case 'budget': return `${nameOf(R.legal(cat, s).player)}: budget it`;
      case 'draw': return R.legal(cat, s).dip ? `${nameOf(s.reader)} reads Market dip` : `${nameOf(s.reader)} draws a life event`;
      case 'pick': return `${nameOf(s.reader)} reads ${esc(defs[s.zones.eventCurrent[0]].title)}`;
      case 'reveal': return 'Everyone has picked';
      case 'dip': return 'Market dip: −12%';
      case 'result': return s.last.type === 'dip' ? 'Market dip results' : `${esc(defs[s.last.card].title)}: ${esc(defs[s.last.card].answer)} was the smart move`;
      case 'grow': return `Month ${s.month}: grow it`;
      case 'end': {
        const names = s.result.winners.map(nameOf);
        return `${s.result.winners.length > 1 ? `Tie: ${names.join(' and ')} share the win` : `${names[0]} wins`} with ${s.result.best}`;
      }
      default: return '';
    }
  }

  function leftText(left, debt, maxDebt) {
    if (debt > maxDebt) return maxDebt ? 'Pay debt is more than the ' + money(maxDebt) + ' you owe.' : 'You have no debt to pay.';
    return left === 0 ? 'All placed.' : left > 0 ? money(left) + ' left to place.' : money(-left) + ' too much.';
  }
  function focusSel(sel) { const el = root.querySelector(sel); if (el) el.focus(); }

  // ---------- The table sheet: Score Pads, the table, history, rules ----------
  const sheet = document.createElement('dialog');
  sheet.className = 'cg cg-sheet';
  sheet.setAttribute('aria-labelledby', 'cg-sheet-h');
  document.body.appendChild(sheet);

  // Two spellings of a number: full for wide screens and screen readers, compact for phones.
  function num(full, compact) {
    return compact === full ? esc(full) : `<span class="cg-full">${esc(full)}</span><span class="cg-cmp" aria-hidden="true">${esc(compact)}</span>`;
  }
  const short = (n) => {
    const a = Math.abs(n);
    if (a < 1000) return money(n);
    return (n < 0 ? '−' : '') + '$' + (a < 10000 ? (Math.round(a / 100) / 10).toString() : Math.round(a / 1000).toString()) + 'k';
  };
  function scorePad(i) {
    const p = state.players[i];
    const c = defs[p.career];
    const h = p.home ? defs[p.home] : null;
    const take = R.takeHomeOf(cat, p);
    const bills = h ? R.billsOf(cat, p) : null;
    const box = (label, val) => `<div><dt>${label}</dt><dd>${val === '' || val == null ? '<span class="muted">–</span>' : val}</dd></div>`;
    const check = (on, val) => (on ? 'Yes, ' + val : 'No');
    const head = `<dl class="cg-padhead">
      ${box('Name', esc(p.name))}${box('Career', esc(c.title))}${box('Home', h ? esc(h.title) : '')}
      ${box('Take-home', money(take) + (p.raise ? ` <small>(+${money(p.raise)} raise)</small>` : ''))}${box('Goal (7× pay)', money(p.goal))}
      ${box('Bills', bills == null ? '' : money(bills))}${box('Left to split', bills == null ? '' : money(take - bills))}
      ${box('Health plan (P7)', check(p.monthly.health, money(p.monthly.health) + '/mo'))}${box('Auto-invest / mo', p.autoInvest ? money(p.autoInvest) : '')}
      ${box('Start wellbeing', h ? p.wellbeing0 : '')}${box("Renter's (P2)", check(p.monthly.renters, money(p.monthly.renters) + '/mo'))}
      ${box('Car (P4)', check(p.monthly.car, money(p.monthly.car) + '/mo'))}${box('4% savings (G5)', check(p.g5, 'checked'))}
      ${p.autoSave ? box('Auto-save / mo', money(p.autoSave)) : ''}
    </dl>`;
    const rows = p.pad || [];
    const end = state.phase === 'end';
    const total = end ? state.result.scores[i].total : null;
    const last = rows.length ? rows[rows.length - 1].m : -1;
    const body = Array.from({ length: 13 }, (x, m) => {
      let r = rows.find((q) => q.m === m);
      let live = false;
      if (!r && state.month && m === state.month && !end) { r = p; live = true; }
      const off = m > state.months;
      const label = m === 0 ? 'Start' : String(m);
      const clock = m === 9 ? `<small class="cg-clock">Express ends</small>` : '';
      if (!r) return `<tr class="${off ? 'off' : ''}"><th scope="row">${label}${clock}</th>${'<td></td>'.repeat(7)}</tr>`;
      const cell = (n) => `<td>${num(money(n), short(n))}</td>`;
      return `<tr class="${live ? 'now' : ''}${m === 9 ? ' clock' : ''}"><th scope="row">${label}${live ? ' <small>now</small>' : ''}${clock}</th>${cell(r.cash)}${cell(r.saved)}${cell(r.invested)}${cell(r.debt)}<td>${r.credit}</td><td>${r.wellbeing}</td><td>${end && m === last ? `<b>${total}</b>` : ''}</td></tr>`;
    }).join('');
    const th = (full, cmp) => `<th scope="col">${num(full, cmp)}</th>`;
    return `${head}<div class="cg-padwrap"><table class="cg-padtable"><caption class="sr">${esc(p.name)}’s Score Pad, one row per month</caption>
      <thead><tr>${th('Month', 'Mo')}${th('Cash', 'Cash')}${th('Saved', 'Saved')}${th('Invested', 'Inv.')}${th('Debt', 'Debt')}${th('Credit', 'Cred.')}${th('Wellbeing', 'Well.')}${th('Life Score', 'Score')}</tr></thead>
      <tbody>${body}</tbody></table></div>`;
  }
  function sheetBody() {
    const s = state;
    if (sheetTab === 'pads') {
      if (padPlayer >= s.players.length) padPlayer = 0;
      return `<div class="cg-ptabs" role="tablist" aria-label="Whose Score Pad">${s.players.map((p, i) => `<button role="tab" class="cg-ptab" aria-selected="${i === padPlayer}" data-act="pad" data-i="${i}">${esc(p.name)}</button>`).join('')}</div>
        <div class="cg-pad" role="tabpanel">${scorePad(padPlayer)}</div>`;
    }
    if (sheetTab === 'table') {
      const out = s.zones.eventOut;
      return `<div class="cg-tablegrid">${s.players.map((p, i) => `<section><h3>${nameOf(i)}${s.month && s.phase !== 'end' && i === s.reader ? ' <span class="tag">Reader</span>' : ''}</h3><div class="cg-thumbs">
          ${cardImg(defs[p.career].art, careerAlt(defs[p.career]), { lazy: true })}${p.home ? cardImg(defs[p.home].art, homeAlt(defs[p.home]), { lazy: true }) : ''}</div></section>`).join('')}</div>
        <h3>Middle of the table</h3>
        <div class="cg-thumbs">
          <figure>${deckPile('art/BACK_event.png', s.zones.eventDeck.length, `Life event deck, ${s.zones.eventDeck.length} cards`)}<figcaption>Life events · ${s.zones.eventDeck.length}</figcaption></figure>
          <figure>${out.length ? cardImg(defs[out[out.length - 1]].art, 'Top of the sat-out pile: ' + defs[out[out.length - 1]].title, { lazy: true }) : '<div class="cg-slot"></div>'}<figcaption>Sat out · ${out.length}</figcaption></figure>
          ${s.zones.dipAside.length ? `<figure>${cardImg(cat.marketDip.back, 'Market dip, face down', { lazy: true })}<figcaption>Market dip · month ${s.dipMonth}</figcaption></figure>` : ''}
          <figure>${deckPile('art/BACK_career.png', s.zones.careerDeck.length, `Career deck, ${s.zones.careerDeck.length} cards`)}<figcaption>Careers · ${s.zones.careerDeck.length}</figcaption></figure>
        </div>
        ${s.zones.housingTable.length && s.phase !== 'housing' ? `<h3>Homes nobody took</h3><div class="cg-thumbs">${s.zones.housingTable.map((id) => cardImg(defs[id].art, homeAlt(defs[id]), { lazy: true })).join('')}</div>` : ''}`;
    }
    if (sheetTab === 'log') {
      return s.log.length ? `<ol class="cg-log" reversed>${s.log.slice().reverse().map((l) => `<li>${esc(l.text)}</li>`).join('')}</ol>` : '<p class="muted">Nothing has happened yet.</p>';
    }
    return `<div class="cg-rules"><div class="cg-thumbs">${cardImg(cat.reference[0].art, R1_ALT, { lazy: true })}${s.mode === 'express' ? cardImg(cat.reference[1].art, R2_ALT, { lazy: true }) : ''}</div>
      <div><h3>How your Life Score works</h3><p>${esc(cat.scorePad.intro)}</p><dl class="cg-facts">${cat.scorePad.parts.map((x) => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>
      <h3>Money rules</h3><p>${esc(cat.scorePad.money)}</p><p><a href="index.html#rules">The full Quick-Start Guide</a></p></div></div>`;
  }
  function renderSheet() {
    const tabs = [['pads', 'Score Pads'], ['table', 'Table'], ['log', 'History'], ['rules', 'Rules']];
    sheet.innerHTML = `<div class="cg-sheet-in">
      <header><h2 id="cg-sheet-h">The table</h2><button class="btn" data-act="sheet-close">Close</button></header>
      <div class="cg-tabs" role="tablist" aria-label="Table sheet">${tabs.map(([k, t]) => `<button role="tab" id="tab-${k}" aria-selected="${k === sheetTab}" aria-controls="cg-sheet-p" data-act="tab" data-tab="${k}"${k === sheetTab ? '' : ' tabindex="-1"'}>${t}</button>`).join('')}</div>
      <div id="cg-sheet-p" role="tabpanel" aria-labelledby="tab-${sheetTab}">${sheetBody()}</div></div>`;
  }
  function openSheet(tab) {
    if (!state) return;
    if (tab) sheetTab = tab;
    const L = R.legal(cat, state);
    padPlayer = 'player' in L && L.player != null ? L.player : state.reader || 0;
    renderSheet();
    if (!sheet.open) sheet.showModal();
    const t = sheet.querySelector('[role="tab"][aria-selected="true"]'); if (t) t.focus();
  }
  sheet.addEventListener('click', (ev) => {
    if (ev.target === sheet) { sheet.close(); return; } // a click on the backdrop
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.dataset.act === 'sheet-close') sheet.close();
    else if (t.dataset.act === 'tab') { sheetTab = t.dataset.tab; renderSheet(); focusIn(sheet, `#tab-${sheetTab}`); }
    else if (t.dataset.act === 'pad') { padPlayer = Number(t.dataset.i); renderSheet(); focusIn(sheet, `.cg-ptab[data-i="${padPlayer}"]`); }
  });
  sheet.addEventListener('keydown', (ev) => {
    const t = ev.target;
    if (!t.matches || !t.matches('[role="tab"]') || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
    const list = Array.from(t.parentNode.querySelectorAll('[role="tab"]'));
    const next = list[(list.indexOf(t) + (ev.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
    ev.preventDefault();
    next.click();
  });
  sheet.addEventListener('close', () => { const b = root.querySelector('[data-act="sheet"]'); if (b) b.focus(); });
  function focusIn(el, sel) { const x = el.querySelector(sel); if (x) x.focus(); }

  // ---------- Table effects (presentation only; skipped with reduced motion) ----------
  const bannered = new Set(); // banners already shown this page, by match, month and step
  function banner(kicker, big, cls) {
    const el = document.createElement('div');
    el.className = 'cg-banner' + (cls ? ' ' + cls : '');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="cg-banner-in"><small>${esc(kicker)}</small><b>${esc(big)}</b></div>`;
    root.appendChild(el);
    setTimeout(() => el.remove(), 1900);
  }
  const CONFETTI = ['#4ab535', '#0d0d0d', '#faf9f5', '#1f7a17', '#d3e8c5', '#c8c8c6']; // the print inks
  function confetti(host, n, wide) {
    if (!host) return;
    const box = document.createElement('div');
    box.className = 'cg-confetti' + (wide ? ' is-wide' : '');
    box.setAttribute('aria-hidden', 'true');
    let html = '';
    for (let i = 0; i < n; i++) {
      const x = (Math.random() * 2 - 1) * (wide ? 50 : 140);
      const y = wide ? 60 + Math.random() * 50 : -(60 + Math.random() * 120);
      html += `<i style="--x:${x.toFixed(1)}${wide ? 'vw' : 'px'};--y:${y.toFixed(1)}${wide ? 'vh' : 'px'};--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${CONFETTI[i % CONFETTI.length]};--d:${Math.round(Math.random() * (wide ? 900 : 160))}ms;--s:${(0.6 + Math.random() * 0.8).toFixed(2)}"></i>`;
    }
    box.innerHTML = html;
    (wide ? document.body : host).appendChild(box);
    setTimeout(() => box.remove(), wide ? 4200 : 1600);
  }
  // Numbers on a fresh step count up from zero, keeping their $ and commas.
  function countUp(el, delay) {
    const m = /^(\$?)([\d,]+)$/.exec(el.textContent.trim());
    if (!m) return;
    const end = Number(m[2].replace(/,/g, ''));
    if (!end) return;
    const fmt = (v) => m[1] + Math.round(v).toLocaleString('en-US');
    const dur = 750;
    let t0 = 0;
    el.textContent = fmt(0);
    const step = (now) => {
      if (!el.isConnected) return;
      if (!t0) t0 = now + (delay || 0);
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      el.textContent = fmt(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function fx() {
    if (calm() || screen !== 'game' || !state) return;
    root.querySelectorAll('.cg-big b, .cg-split-v:not(#cg-left), .cg-bar-row b').forEach((el, i) => countUp(el, 120 + (i % 6) * 60));
    const ph = state.phase;
    const key = `${state.id}:${state.month}:${ph}`;
    const first = !bannered.has(key);
    bannered.add(key);
    if (ph === 'payday' && first) banner(state.mode === 'express' ? 'Express round' : 'Full year', `Month ${state.month} of ${state.months}`);
    if (ph === 'dip' && first) {
      banner('Month ' + state.month, 'Market dip −12%', 'is-bad');
      const felt = root.querySelector('.cg-felt');
      if (felt) felt.classList.add('is-shake');
    }
    if (ph === 'grow' && first && state.last && state.last.growMonth) banner('Investments grow', 'Growth month', 'is-good');
    if (ph === 'end') saveHistory();
    if (ph === 'end' && first) {
      const w = state.result.winners.map((i) => state.players[i].name);
      banner(w.length > 1 ? 'It’s a tie' : 'Winner', w.join(' & '), 'is-win');
      setTimeout(() => confetti(root, 140, true), 350);
    }
    if (ph === 'result' && state.last && state.last.type !== 'dip') {
      root.querySelectorAll('.cg-results > li.is-right').forEach((li, i) => setTimeout(() => confetti(li, 26), 650 + i * 120));
    }
  }
  // A light 3D tilt on the big card and the housing cards, for mouse users.
  const canHover = matchMedia('(hover: hover) and (pointer: fine)');
  root.addEventListener('pointermove', (ev) => {
    if (!canHover.matches || calm()) return;
    const el = ev.target.closest('.cg-tilt, .cg-home');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
    el.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
    el.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%');
    el.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%');
  });
  root.addEventListener('pointerout', (ev) => {
    const el = ev.target.closest('.cg-tilt, .cg-home');
    if (el && !el.contains(ev.relatedTarget)) { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); }
  });

  // ---------- Render ----------
  function render() {
    let body;
    pendingPlayed = [];
    selBill = 0;
    if (screen === 'setup') body = setupScreen();
    else if (screen === 'resume') body = resumeScreen();
    else if (screen === 'broken') body = brokenScreen();
    else {
      const L = R.legal(cat, state);
      const views = { deal: dealScreen, housing: housingScreen, payday: paydayScreen, budget: budgetScreen, draw: drawScreen,
        pick: pickScreen, reveal: revealScreen, dip: dipScreen, result: resultScreen, grow: growScreen, end: endScreen };
      const err = flash && state.phase !== 'budget' ? `<p class="cg-error" role="alert">${esc(flash)}</p>` : '';
      body = `<header class="cg-top">
          <div class="cg-bar"><p class="cg-eyebrow">${eyebrow()}</p>${monthTrack()}<button class="btn small" data-act="sheet" aria-haspopup="dialog">Score Pads</button></div>
          <h2 class="cg-h rad" tabindex="-1">${heading()}</h2>
          ${seats()}
        </header>
        ${stale ? `<div class="cg-stale" role="alert"><p><b>This match moved on in another tab.</b> Reload to pick up the latest turn.</p><button class="btn primary" data-act="reload">Reload the match</button></div>` : ''}
        <div class="cg-body cg-ph-${state.phase}${stale ? ' is-stale' : ''}">${views[state.phase](L)}${err}</div>
        <p class="cg-foot small"><a href="index.html#rules">Rules</a>${state.phase === 'end' ? '' : `<button class="linkish" data-act="menu-new">Start a new match</button>`}</p>`;
    }
    const enterKey = screen + ':' + (state ? state.rev + ':' + (ui.handoff ? 1 : 0) : '');
    const entering = enterKey !== lastEnterKey;
    lastEnterKey = enterKey;
    root.innerHTML = `<div id="cg-live" class="sr" aria-live="polite"></div><div class="cg-felt cg-felt-${screen}${entering ? ' is-enter' : ''}">${body}</div>`;
    pendingPlayed.forEach((k) => played.add(k));
    // A new step starts at the top of the table, not wherever the last (often long) step was scrolled to.
    if (entering && screen === 'game' && root.getBoundingClientRect().top < 76) {
      root.style.scrollMarginTop = '76px';
      root.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    }
    if (screen === 'game' && state.phase === 'budget') updateBudget(readBudget());
    if (entering) fx();
    guardUntil = performance.now() + 400;
    if (state) root.querySelectorAll('[data-cmd], #cg-budget').forEach((b) => { b.dataset.rev = state.rev; });
    if (stale) root.querySelectorAll('.cg-body button').forEach((b) => { b.disabled = true; });
    // Move focus to the new step's heading when the step changes (not on every keystroke).
    const key = screen + ':' + (state ? state.rev + ':' + (ui.handoff ? 1 : 0) : '');
    if (key !== lastFocusKey) {
      const h = root.querySelector('.cg-h');
      if (h && lastFocusKey) h.focus({ preventScroll: false });
      lastFocusKey = key;
    } else if (flash) {
      // Keep keyboard and screen-reader users in place after a rejected move.
      const sub = root.querySelector('#cg-budget button[type="submit"]') || root.querySelector('.cg-error');
      if (sub) { if (!sub.matches('button')) sub.tabIndex = -1; sub.focus(); }
    }
  }

  // ---------- Events ----------
  root.addEventListener('keydown', (ev) => { if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) ev.preventDefault(); });
  root.addEventListener('click', (ev) => {
    // Dealing money: quick repeated taps are expected here, so this runs before the double-click guard.
    if (skipClick && ev.target.closest('.cg-chip')) { ev.preventDefault(); return; }
    const chip = ev.target.closest('.cg-chip');
    if (chip) { ev.preventDefault(); pickBill(chip); return; }
    const clr = ev.target.closest('[data-act="pile-clear"]');
    if (clr) {
      ev.preventDefault();
      const inp = document.getElementById('cg-budget').elements[clr.dataset.pile];
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const pileHit = ev.target.closest('.cg-pile');
    if (pileHit && selBill && !ev.target.matches('input')) {
      ev.preventDefault(); // don't open the keyboard; drop the bill instead
      const from = root.querySelector('.cg-chip.is-sel');
      addToPile(pileHit.dataset.pile, selBill, from && from.getBoundingClientRect());
      return;
    }
    const t = ev.target.closest('button, [data-cmd]');
    if (!t || t.disabled) return;
    // A double click must not carry over onto the next step's button in the same spot.
    if (ev.detail > 1 || performance.now() < guardUntil) { ev.preventDefault(); return; }
    const act = t.dataset.act;
    const cmd = t.dataset.cmd;
    if (cmd) {
      ev.preventDefault();
      const L = R.legal(cat, state);
      const c = { type: cmd };
      if (t.dataset.rev != null) c.rev = Number(t.dataset.rev); // the turn this button was drawn for
      if ('player' in L) c.player = L.player;
      if (t.dataset.home) c.home = t.dataset.home;
      if (t.dataset.choice) c.choice = t.dataset.choice;
      if (holding) return;
      if (t.classList.contains('cg-choice') && !calm()) {
        // Show the chosen card-button for a beat, then play the move.
        holding = true;
        t.classList.add('is-chosen');
        t.parentNode.classList.add('is-choosing');
        setTimeout(() => { holding = false; send(c); }, 280);
        return;
      }
      send(c);
      return;
    }
    switch (act) {
      case 'continue': screen = 'game'; flash = ''; render(); break;
      case 'new': case 'menu-new': ui = { confirmNew: true, back: screen }; screen = 'resume'; render(); focusSel('#cg-confirm-q'); break;
      case 'new-no': screen = ui.back || 'resume'; ui = {}; render(); focusSel('.cg-h'); break;
      case 'new-yes': try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } state = null; screen = 'setup'; ui = {}; flash = ''; render(); break;
      case 'reset-broken': state = null; screen = 'setup'; ui = {}; render(); break;
      case 'again': try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } state = null; screen = 'setup'; ui = {}; flash = ''; render(); break;
      case 'handoff': ui.handoff = true; render(); break;
      case 'sheet': openSheet(t.dataset.tab); break;
      case 'reload': location.reload(); break;
      case 'rest-save': {
        const L = R.legal(cat, state);
        const b = readBudget();
        const others = (b.spend || 0) + (b.debt || 0) + (b.invest || 0);
        ui.budget = Object.assign(b, { save: Math.max(0, L.total - others) });
        flash = '';
        render();
        const s = root.querySelector('input[name="save"]'); if (s) s.focus();
        break;
      }
      default: break;
    }
  });
  function readBudget() {
    const f = document.getElementById('cg-budget');
    const out = {};
    if (!f) return out;
    ['save', 'spend', 'debt', 'invest'].forEach((k) => {
      const raw = f.elements[k].value.replace(/[$,\s]/g, '');
      out[k] = raw === '' ? 0 : (/^\d+$/.test(raw) ? Number(raw) : NaN);
    });
    return out;
  }
  root.addEventListener('input', (ev) => {
    const f = ev.target.form;
    if (f && f.id === 'cg-budget') {
      const b = readBudget();
      ui.budget = {};
      ['save', 'spend', 'debt', 'invest'].forEach((k) => { ui.budget[k] = f.elements[k].value; });
      updateBudget(b);
    }
  });
  root.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.name === 'home') {
      ui.home = t.value;
      root.querySelectorAll('.cg-home').forEach((l) => l.classList.toggle('is-up', l.contains(t)));
      const old = root.querySelector('.cg-preview');
      old.insertAdjacentHTML('afterend', housingPreview(R.legal(cat, state)));
      old.remove();
      root.querySelectorAll('[data-cmd]').forEach((x) => { x.dataset.rev = state.rev; });
      const b = root.querySelector('.cg-preview .btn');
      if (b) { b.focus({ preventScroll: true }); root.querySelector('.cg-preview').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    }
    if (t.form && t.form.id === 'cg-setup' && (t.name === 'count' || t.name === 'mode')) {
      const f = t.form;
      ui.count = Number(f.elements.count.value);
      ui.mode = f.elements.mode.value;
      ui.names = Array.from({ length: 6 }, (x, i) => (f.elements['n' + i] ? f.elements['n' + i].value : (ui.names || [])[i] || ''));
      render();
      const r = root.querySelector(`input[name="${t.name}"]:checked`); if (r) r.focus();
    }
  });
  root.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (f.id === 'cg-setup') {
      const count = Number(f.elements.count.value);
      const mode = f.elements.mode.value;
      const names = Array.from({ length: count }, (x, i) => f.elements['n' + i].value);
      const rng = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
      const res = R.createMatch(cat, { names, mode }, rng);
      if (res.error) { flash = res.error; ui = { count, mode, names }; render(); return; }
      try { localStorage.setItem(PREFS, JSON.stringify({ count, mode, names })); } catch (e) { /* optional */ }
      state = null;
      writeSave(res.state);
      state = res.state;
      screen = 'game'; flash = ''; ui = {};
      render();
    } else if (f.id === 'cg-budget') {
      if (performance.now() < guardUntil) return;
      const L = R.legal(cat, state);
      const b = readBudget();
      if (!Object.values(b).every((n) => Number.isFinite(n))) { flash = 'Use whole dollar amounts, like 250.'; render(); return; }
      send(Object.assign({ type: 'SUBMIT_BUDGET', player: L.player, rev: Number(f.dataset.rev) }, b));
    }
  });

  // ---------- Start ----------
  const saved = readSave();
  if (saved.broken) {
    try { localStorage.setItem(KEY + '.broken', saved.raw); localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    brokenReason = saved.broken;
    screen = 'broken';
  } else if (saved.state) {
    state = saved.state;
    screen = 'resume';
  }
  render();
})();
