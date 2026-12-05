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
  const STEP = { payday: 'Get paid', budget: 'Budget it', draw: 'Live it', pick: 'Live it', reveal: 'Live it', dip: 'Live it', result: 'Live it', grow: 'Grow it' };

  let state = null;     // the saved match, or null
  let busy = false;     // blocks a second click while a command is being applied
  let stale = false;    // another tab moved this match on
  let screen = 'setup'; // setup | resume | game | broken
  let brokenReason = '';
  let ui = {};          // presentation-only choices, never saved: handoff seen, highlighted home, budget draft
  let flash = '';       // last error, shown under the controls
  let lastFocusKey = '';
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
      <p class="cg-cardtop-foot" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path fill="currentColor" d="M5 7V5a3 3 0 0 1 6 0v2h1v7H4V7h1zm1.5 0h3V5a1.5 1.5 0 0 0-3 0v2z"/></svg>Answer hidden until everyone picks</p></div>`;
  }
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
  const choiceBtn = (cmd, k, label, extra) => `<button class="btn cg-choice" data-cmd="${cmd}" data-choice="${k}"${extra || ''}><b>${esc(k.length === 1 ? k : k[0].toUpperCase() + k.slice(1))}</b><span>${esc(label)}</span></button>`;

  // ---------- Top of the table: where we are, and the seats ----------
  function eyebrow() {
    if (state.phase === 'deal' || state.phase === 'housing') return `Set up · ${state.mode === 'express' ? 'Express round, 9 months' : 'Full year, 12 months'}`;
    if (state.phase === 'end') return `Match over · ${state.months} months played`;
    return `Month ${state.month} of ${state.months} · ${STEP[state.phase]} · ${state.zones.eventDeck.length} in the deck`;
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
  function seats() {
    if (state.phase === 'deal' || state.phase === 'end') return '';
    return `<ul class="cg-seats" aria-label="Seats, in turn order going left">${state.players.map((p, i) => {
      const [txt, cls] = seatState(i);
      return `<li class="cg-seat ${cls}"${cls === 'on' ? ' aria-current="true"' : ''}><b>${esc(p.name)}</b>${txt ? `<span>${txt}</span>` : ''}${p.debt ? `<span class="cg-seat-debt">${money(p.debt)} debt</span>` : ''}</li>`;
    }).join('')}</ul><p class="cg-seats-sum">${seatSummary()}</p>`;
  }
  const stage = (card, side) => `<div class="cg-stage"><div class="cg-card">${card}</div><div class="cg-side">${side}</div></div>`;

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
      <h1 class="cg-h" tabindex="-1">Set up your table</h1>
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
      <h1 class="cg-h" tabindex="-1">Your match is saved</h1>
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
          return `<figure class="cg-dealt">${cardImg(c.art, careerAlt(c), { cls: anim('deal' + i, 'cg-deal-in'), style: `animation-delay:${i * 80}ms` })}
            <figcaption><b>${esc(p.name)}</b><span class="small muted">${esc(c.title)} · ${money(c.takeHome)} take-home</span></figcaption></figure>`;
        }).join('')}</div>
      </div>
      <div class="cg-go"><button class="btn primary big" data-cmd="CONFIRM_DEAL">Pick homes</button><span class="small muted">Lowest take-home picks a Housing card first.</span></div>`;
  }

  function housingPreview(L) {
    const p = state.players[L.player];
    const c = defs[p.career];
    const sel = L.homes.includes(ui.home) ? defs[ui.home] : null;
    const who = `<p class="cg-preview-who">${esc(p.name)} · ${esc(c.title)}</p>`;
    if (!sel) {
      return `<div class="cg-preview">${who}
        <h3>Choose a home</h3>
        ${eq([['Take-home', money(c.takeHome) + '/mo'], ['Start cash', money(c.startCash)], c.studentLoan && ['Student loan', money(c.studentLoan) + '/mo']])}
        <p class="small muted">Pick a Housing card to see what it costs each month and at move-in.</p></div>`;
    }
    const bills = sel.rent + sel.power + sel.gas + c.studentLoan;
    const share = Math.round(bills / c.takeHome * 100);
    const debt = Math.max(0, sel.moveIn - c.startCash);
    return `<div class="cg-preview" aria-live="polite">${who}
      <h3>${esc(sel.title)} <span class="tag">${esc(sel.band)}</span></h3>
      <p class="cg-big"><b>${money(c.takeHome - bills)}</b><span>left to split a month</span></p>
      ${eq([['Take-home', money(c.takeHome)], ['Rent', '−' + money(sel.rent)], ['Power &amp; water', '−' + money(sel.power)], ['Car gas', '−' + money(sel.gas)],
        c.studentLoan && ['Student loan', '−' + money(c.studentLoan)]])}
      <p class="cg-share${share > 40 ? ' bad' : ''}"><span class="cg-sbar" aria-hidden="true"><i style="width:${Math.min(100, share)}%"></i><b style="left:40%"></b></span>
        <span>Bills are ${share}% of take-home${share > 40 ? ': over 40%, −1 wellbeing every month' : ''}</span></p>
      ${eq([['Move-in', money(sel.moveIn)], debt ? ['On debt', `<span class="neg">${money(debt)}</span>`] : ['Cash left', money(c.startCash - sel.moveIn)], ['Start wellbeing', sel.wellbeing]])}
      <button class="btn primary big" data-cmd="PICK_HOME" data-home="${sel.id}">${esc(p.name)} takes ${esc(sel.title)}</button>
    </div>`;
  }
  function housingScreen(L) {
    return `<div class="cg-housing">
        <fieldset class="cg-homes"><legend class="sr">Housing cards still on the table</legend>
        ${L.homes.map((id) => { const h = defs[id]; return `<label class="cg-home${ui.home === id ? ' is-up' : ''}"><input class="sr" type="radio" name="home" value="${id}"${ui.home === id ? ' checked' : ''}>
          ${cardImg(h.art, homeAlt(h))}
          <span class="cg-home-cap"><span>${money(h.rent)} rent</span> <span>${money(h.moveIn)} move-in</span></span></label>`; }).join('')}
        </fieldset>
        ${housingPreview(L)}
      </div>`;
  }

  // A player's panel: name, one big number, then the small print.
  const tile = (i, big, bigLabel, body, cls, tag) => `<section class="cg-tile${cls ? ' ' + cls : ''}"><h3>${nameOf(i)}${tag || ''}</h3>` +
    (big != null ? `<p class="cg-big"><b>${big}</b><span>${bigLabel}</span></p>` : '') + body + '</section>';
  const eq = (rows) => '<dl class="cg-eq">' + rows.filter(Boolean).map((r) => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('') + '</dl>';

  function paydayScreen() {
    const rows = state.last.rows;
    return `<p class="cg-sub">Bills pay themselves. What’s left, plus any leftover cash, is each player’s to split.</p>
      <div class="cg-tiles">${rows.map((r) => tile(r.p, money(r.toSplit), 'to split', eq([
        ['Take-home', money(r.takeHome)], ['Bills', '−' + money(r.bills)],
        r.plans && ['Plans', '−' + money(r.plans)], r.autoInvest && ['Auto-invest', '−' + money(r.autoInvest)],
        r.autoSave && ['Auto-save', '−' + money(r.autoSave)], r.leftover && [state.month === 1 ? 'Cash on hand' : 'Leftover cash', '+' + money(r.leftover)]
      ]) + (r.changes.length ? changesHtml(r.changes) : ''))).join('')}</div>
      <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">Budget it</button></div>`;
  }

  function budgetScreen(L) {
    const p = state.players[L.player];
    const d = ui.budget || {};
    const v = (k) => (d[k] == null ? '' : d[k]);
    const amounts = {};
    PILES.forEach((k) => { amounts[k] = Number(d[k]) || 0; });
    const over40 = R.billsOf(cat, p) > cat.rules.billsShare * R.takeHomeOf(cat, p);
    const field = (k, label, help, off) => `<label class="cg-pile cg-pile-${k}${off ? ' is-off' : ''}"><span class="cg-pile-l"><i aria-hidden="true"></i>${label}</span>
      <span class="cg-money"><span aria-hidden="true">$</span><input inputmode="numeric" pattern="[0-9]*" name="${k}" value="${off ? '' : esc(v(k))}" placeholder="0" aria-describedby="h-${k}"${off ? ' readonly aria-disabled="true" tabindex="-1"' : ''}></span>
      <small id="h-${k}">${help}</small></label>`;
    const next = state.order.length - state.turn - 1 ? 'Then pass to ' + state.order.slice(state.turn + 1).map(nameOf).join(', ') + '.' : 'Last budget this month.';
    return `<form id="cg-budget" class="cg-budget" novalidate>
        <div class="cg-split">
          <div class="cg-split-top">
            <div><span class="cg-split-k">To split</span><b class="cg-split-v">${money(L.total)}</b></div>
            <div class="cg-split-left"><span class="cg-split-k">Left to place</span><b class="cg-split-v" id="cg-left" aria-live="polite"></b></div>
          </div>
          <div class="cg-meter" aria-hidden="true">${PILES.map((k) => `<span class="m-${k}"></span>`).join('')}</div>
          ${over40 ? '<p class="cg-note">Rent + bills are over 40% of take-home: −1 wellbeing this month.</p>' : ''}
        </div>
        <div class="cg-piles">
          ${field('save', 'Save', 'Goes to Saved.')}
          ${field('spend', 'Spend', 'Cash for this month’s prices. Leftover rolls over. <b>$0 = −1 wellbeing.</b>')}
          ${field('debt', 'Pay debt', L.maxDebt ? 'You owe ' + money(L.maxDebt) + '.' : 'No debt to pay.', !L.maxDebt)}
          ${field('invest', 'Invest', 'Grows 2% in months 3, 6, 9, 12.')}
        </div>
        ${flash ? `<p class="cg-error" role="alert">${esc(flash)}</p>` : ''}
        <div class="cg-budget-go"><button class="btn primary big" type="submit">Lock in ${esc(p.name)}’s split</button>
          <button class="btn" type="button" data-act="rest-save">Put the rest in Save</button><span class="small muted">${next}</span></div>
        <p class="cg-now small"><span>${esc(p.name)} now</span> Cash ${money(p.cash)} · Saved ${money(p.saved)} · Invested ${money(p.invested)} · Debt ${money(p.debt)} · Credit ${p.credit} · Wellbeing ${p.wellbeing}</p>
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
    el.textContent = debtBad ? (L.maxDebt ? 'Too much on debt' : 'No debt to pay') : left === 0 ? 'All placed ✓' : left > 0 ? money(left) : money(-left) + ' too much';
    el.title = leftText(left, val('debt'), L.maxDebt);
    el.parentNode.className = 'cg-split-left' + (debtBad || left < 0 ? ' bad' : left === 0 ? ' ok' : '');
    const base = Math.max(L.total, placed, 1);
    PILES.forEach((k) => { const s = root.querySelector('.cg-meter .m-' + k); if (s) s.style.width = (val(k) / base * 100) + '%'; });
  }

  // The middle of the table: face-down deck, the sat-out pile (newest on top), Market dip set aside.
  function tableCenter(withDeck) {
    const out = state.zones.eventOut;
    const top = out.length ? defs[out[out.length - 1]] : null;
    const parts = [];
    if (withDeck) parts.push(`<figure>${deckPile('art/BACK_event.png', state.zones.eventDeck.length, `Life event deck, ${state.zones.eventDeck.length} cards face down`)}<figcaption>Deck · ${state.zones.eventDeck.length}</figcaption></figure>`);
    parts.push(`<figure>${top ? `<div class="cg-deck">${out.length > 1 ? '<span class="cg-deck-under" aria-hidden="true"></span>' : ''}${cardImg(top.art, `Sat-out pile, ${out.length} cards. On top: ${top.title}.`, { lazy: true })}</div>` : '<div class="cg-slot" aria-label="Sat-out pile, empty" role="img"></div>'}<figcaption>Sat out · ${out.length}</figcaption></figure>`);
    if (state.zones.dipAside.length) parts.push(`<figure>${cardImg(cat.marketDip.back, `Market dip, set aside face down until month ${state.dipMonth}.`, {})}<figcaption>Set aside · month ${state.dipMonth}</figcaption></figure>`);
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
        <button class="btn primary big" data-act="handoff">I’m ${esc(p.name)}: show my choices</button></div>`;
    } else {
      panel = `<div class="cg-pick cat-${e.cat}" role="group" aria-labelledby="cg-pick-q"><p id="cg-pick-q" class="cg-pick-q"><b>${esc(p.name)}</b>, pick one</p>
        ${L.choices.map((k) => choiceBtn('PICK', k, e.choices[k])).join('')}
        <p class="small muted">Your pick stays secret until everyone has picked.</p></div>`;
    }
    return stage(cardTop(e, anim("draw")), panel);
  }

  function revealScreen() {
    const e = defs[state.zones.eventCurrent[0]];
    preload(cardSrc(e.art));
    return stage(cardTop(e, ''), `<div class="cg-say"><p><b>${nameOf(state.reader)}</b>, turn the card over and read the bottom out loud.</p>
      <button class="btn primary big" data-cmd="REVEAL">Reveal the answer</button></div>`);
  }

  function dipScreen(L) {
    const p = state.players[L.player];
    const row = state.dip.rows[L.player];
    const losses = state.dip.rows.map((r) => `<li><b>${nameOf(r.p)}</b> ${r.loss ? `lost ${money(r.loss)}` : 'had nothing invested'}${r.choice ? ` · chose to ${r.choice}` : ''}</li>`).join('');
    const card = `${cardImg(cat.marketDip.art, dipAlt(), { cls: anim('dip') })}
      <figure class="cg-ref">${cardImg(cat.reference[0].art, R1_ALT, { lazy: true })}<figcaption>Your Grow it guide: 1. Hold in a dip.</figcaption></figure>`;
    return stage(card, `<ul class="cg-list">${losses}</ul>
      <div class="cg-pick cat-grow" role="group" aria-label="${esc(p.name)}: hold or sell"><p><b>${esc(p.name)}</b>, sell now or hold? You have ${money(p.invested)} invested${row.loss ? ' after the drop' : ''}.</p>
        ${choiceBtn('DIP_CHOICE', 'hold', `Keep ${money(p.invested)} invested`)}
        ${choiceBtn('DIP_CHOICE', 'sell', `Move ${money(p.invested)} to Saved`)}
      </div>`);
  }

  function resultScreen() {
    const last = state.last;
    if (last.type === 'dip') {
      return stage(cardImg(cat.marketDip.art, dipAlt()), `<ul class="cg-results">${last.rows.map((r) => `<li><h3>${nameOf(r.p)} <span class="tag">${r.choice === 'sell' ? 'Sold' : 'Held'}</span></h3>${changesHtml(r.changes)}</li>`).join('')}</ul>
        <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">Grow it</button></div>`);
    }
    const e = defs[last.card];
    return stage(cardImg(e.art, eventAlt(e), { cls: anim('reveal') }), `<p class="cg-say"><b>${nameOf(state.reader)}</b>, read the bottom out loud.</p>
      <ul class="cg-results">${last.rows.map((r) => {
        if (r.role === 'reader') return `<li class="is-reader"><h3>${nameOf(r.p)} <span class="tag">Reader</span></h3><p class="muted small">Sat this card out.</p></li>`;
        return `<li><h3>${nameOf(r.p)} <span class="tag ${r.correct ? 'ok' : 'bad'}">Picked ${esc(r.choice)}, ${r.correct ? 'right' : 'wrong'}</span></h3>
          ${changesHtml(r.changes, r.correct)}${r.why ? `<p class="small muted cg-why">${esc(r.why)}</p>` : ''}</li>`;
      }).join('')}</ul>
      <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">Grow it</button></div>`);
  }

  function growScreen() {
    const last = state.last;
    const lastMonth = state.month >= state.months;
    const delta = (n, good) => (n ? ` <span class="${good ? 'pos' : 'neg'}">+${money(n)}</span>` : '');
    return `<p class="cg-sub">Debt grows 2% every month.${last.growMonth ? ' <b class="cg-hi">Growth month:</b> investments grow 2%, and savings grow 1% with the 4% box (G5).' : ' Investments grow in months 3, 6, 9 and 12.'} Everyone writes this month’s row on their Score Pad.</p>
      <div class="cg-tiles">${last.rows.map((r) => {
        const p = state.players[r.p];
        return tile(r.p, null, '', eq([
          ['Saved', money(p.saved) + delta(r.saved, true)], ['Invested', money(p.invested) + delta(r.invested, true)],
          ['Debt', money(p.debt) + delta(r.debt, false)], ['Cash', money(p.cash)], ['Credit', p.credit], ['Wellbeing', p.wellbeing]
        ]));
      }).join('')}</div>
      <div class="cg-go"><button class="btn primary big" data-cmd="CONTINUE">${lastMonth ? 'See the Life Scores' : `Start month ${state.month + 1}`}</button><button class="btn" data-act="sheet" data-tab="pads">Score Pads</button></div>`;
  }

  function endScreen() {
    const res = state.result;
    const order = state.players.map((p, i) => i).sort((a, b) => res.scores[b].total - res.scores[a].total);
    const bar = (label, pts, how) => `<div class="cg-bar-row"><span>${label}</span><span class="cg-sbar" aria-hidden="true"><i style="width:${pts / 2.5}%"></i></span><b>${pts}</b><small>${how}</small></div>`;
    return `<p class="cg-sub">Life Score out of 1,000, counted once at the end. Everyone is scored against their own start.</p>
      <div class="cg-tiles cg-finals">${order.map((i) => {
        const p = state.players[i];
        const sc = res.scores[i];
        const win = res.winners.includes(i);
        return tile(i, String(sc.total), 'of 1,000', `<div class="cg-bars">
            ${bar('Savings', sc.parts.savings, `${money(p.saved)} saved + ${money(p.invested)} invested${sc.mult > 1 ? ' × 1.5' : ''}, goal ${money(p.goal)}`)}
            ${bar('Credit', sc.parts.credit, `Credit ${p.credit}, started at 650`)}
            ${bar('Debt', sc.parts.debt, `${money(p.debt)} owed, −1 point per $4`)}
            ${bar('Wellbeing', sc.parts.wellbeing, `Wellbeing ${p.wellbeing} × 25`)}
          </div>${p.cash ? `<p class="small muted">${money(p.cash)} cash on hand doesn’t count.</p>` : ''}`, win ? 'win' : '', win ? ' <span class="tag ok">Winner</span>' : '');
      }).join('')}</div>
      <div class="cg-go"><button class="btn primary big" data-act="again">Play again</button><button class="btn" data-act="sheet" data-tab="pads">Score Pads</button><a class="btn" href="index.html">Home</a></div>`;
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
      case 'result': return s.last.type === 'dip' ? 'Market dip results' : `${esc(defs[s.last.card].answer)} wins: ${esc(defs[s.last.card].title)}`;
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
    const check = (on, val) => (on ? '☑ ' + val : '☐');
    const head = `<dl class="cg-padhead">
      ${box('Name', esc(p.name))}${box('Career', esc(c.title))}${box('Home', h ? esc(h.title) : '')}
      ${box('Take-home', money(take) + (p.raise ? ` <small>(+${money(p.raise)} raise)</small>` : ''))}${box('Goal (7 × take-home)', money(p.goal))}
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

  // ---------- Render ----------
  function render() {
    let body;
    pendingPlayed = [];
    if (screen === 'setup') body = setupScreen();
    else if (screen === 'resume') body = resumeScreen();
    else if (screen === 'broken') body = brokenScreen();
    else {
      const L = R.legal(cat, state);
      const views = { deal: dealScreen, housing: housingScreen, payday: paydayScreen, budget: budgetScreen, draw: drawScreen,
        pick: pickScreen, reveal: revealScreen, dip: dipScreen, result: resultScreen, grow: growScreen, end: endScreen };
      const err = flash && state.phase !== 'budget' ? `<p class="cg-error" role="alert">${esc(flash)}</p>` : '';
      body = `<header class="cg-top">
          <div class="cg-bar"><p class="cg-eyebrow">${eyebrow()}</p><button class="btn small" data-act="sheet" aria-haspopup="dialog">Score Pads &amp; table</button></div>
          <h2 class="cg-h" tabindex="-1">${heading()}</h2>
          ${seats()}
        </header>
        ${stale ? `<div class="cg-stale" role="alert"><p><b>This match moved on in another tab.</b> Reload to pick up the latest turn.</p><button class="btn primary" data-act="reload">Reload the match</button></div>` : ''}
        <div class="cg-body cg-ph-${state.phase}${stale ? ' is-stale' : ''}">${views[state.phase](L)}${err}</div>
        <p class="cg-foot small"><a href="index.html#rules">Rules</a><button class="linkish" data-act="menu-new">Start a new match</button></p>`;
    }
    root.innerHTML = `<div id="cg-live" class="sr" aria-live="polite"></div>${body}`;
    pendingPlayed.forEach((k) => played.add(k));
    if (screen === 'game' && state.phase === 'budget') updateBudget(readBudget());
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
