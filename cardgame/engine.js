// CubLife Pocket Edition: the rules engine. Pure functions over a versioned match state.
// Every move is a command checked here (phase, active player, card, amounts) before anything changes;
// the UI asks `legal(state)` what it may offer and sends commands back through `apply`.
// Printed sources: Quick-Start Guide sides 1-2 ("Guide"), Score Pad front/back ("Pad"), the cards themselves.
(function (root) {
  'use strict';
  const SCHEMA = 'cublife-pocket-match';
  const STATE_VERSION = 1;

  const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  function index(cat) {
    const defs = {};
    const instances = {}; // physical card id -> definition id
    cat.careers.forEach((c) => { defs[c.id] = c; instances[c.id] = c.id; });
    cat.housing.forEach((h) => { defs[h.id] = h; instances[h.id] = h.id; });
    cat.events.forEach((e) => { defs[e.id] = e; instances[e.id] = e.id; });
    defs[cat.marketDip.id] = cat.marketDip; instances[cat.marketDip.id] = cat.marketDip.id;
    cat.reference.forEach((r) => { defs[r.id] = r; r.copies.forEach((c) => { instances[c] = r.id; }); });
    return { defs, instances };
  }

  // ---------- Catalog validation (run at load) ----------
  const OPS = ['gain', 'pay', 'debt', 'wb', 'credit', 'late', 'raise', 'monthly', 'autoInvest', 'autoSave', 'box', 'handler'];
  const HANDLERS = {
    // P6 Sprained ankle + Guide side 2: the price depends on the Health plan box (P7).
    healthPlanPrice(p, op, out) {
      const insured = (p.monthly.health || 0) > 0;
      payPrice(p, insured ? op.insured : op.uninsured, null, out, insured ? 'with your health plan' : 'no health plan');
    }
  };
  function validateCatalog(cat) {
    const errors = [];
    const seen = new Set();
    const all = [].concat(cat.careers, cat.housing, cat.events, [cat.marketDip], cat.reference);
    all.forEach((d) => {
      if (seen.has(d.id)) errors.push('Duplicate card definition ' + d.id);
      seen.add(d.id);
      if (!d.title) errors.push(d.id + ' has no printed title');
      if (!d.art) errors.push(d.id + ' has no artwork reference');
    });
    const { instances } = index(cat);
    const count = Object.keys(instances).length;
    if (cat.careers.length !== 8) errors.push('Expected 8 Career cards, found ' + cat.careers.length);
    if (cat.housing.length !== 8) errors.push('Expected 8 Housing cards, found ' + cat.housing.length);
    if (cat.events.length + 1 !== 45) errors.push('Expected 45 Life event cards, found ' + (cat.events.length + 1));
    const refCount = cat.reference.reduce((s, r) => s + r.copies.length, 0);
    if (refCount !== 12) errors.push('Expected 12 Reference cards, found ' + refCount);
    if (count !== 73) errors.push('Expected 73 physical cards, found ' + count);
    cat.careers.forEach((c) => ['gross', 'takeHome', 'studentLoan', 'startCash'].forEach((k) => {
      if (!Number.isFinite(c[k])) errors.push(c.id + ' is missing ' + k);
    }));
    cat.housing.forEach((h) => ['rent', 'power', 'gas', 'moveIn', 'wellbeing'].forEach((k) => {
      if (!Number.isFinite(h[k])) errors.push(h.id + ' is missing ' + k);
    }));
    const checkOps = (id, ops) => ops.forEach((op) => {
      if (!OPS.includes(op.op)) errors.push(id + ' uses unsupported effect "' + op.op + '"');
      if (op.op === 'handler' && !HANDLERS[op.name]) errors.push(id + ' needs missing handler ' + op.name);
      if (op.op === 'gain' && !['cash', 'saved', 'invested'].includes(op.to)) errors.push(id + ' gains into unknown resource ' + op.to);
      if (op.op === 'monthly' && !['health', 'renters', 'car'].includes(op.box)) errors.push(id + ' sets unknown Score Pad box ' + op.box);
      if ('amt' in op && !(Number.isFinite(op.amt) && op.amt > 0)) errors.push(id + ' has a bad amount');
    });
    cat.events.forEach((e) => {
      if (!cat.CATEGORIES[e.cat]) errors.push(e.id + ' has unknown category ' + e.cat);
      const letters = Object.keys(e.choices);
      if (letters.length < 2) errors.push(e.id + ' needs at least two choices');
      if (!letters.includes(e.answer)) errors.push(e.id + ' answer ' + e.answer + ' is not a choice');
      checkOps(e.id, e.win);
      Object.keys(e.wrong).forEach((k) => {
        if (!letters.includes(k)) errors.push(e.id + ' prices unknown choice ' + k);
        if (k === e.answer) errors.push(e.id + ' prices its own winning choice as wrong');
        checkOps(e.id, e.wrong[k]);
      });
    });
    return errors;
  }

  // ---------- Setup ----------
  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function cleanName(s, i) {
    const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 20);
    return t || 'Player ' + (i + 1);
  }

  // Guide side 2, Set up. Returns the new state at the career deal, or {error}.
  function createMatch(cat, opts, rng) {
    const names = (opts.names || []).map(cleanName);
    const R = cat.rules;
    if (names.length < R.minPlayers || names.length > R.maxPlayers) {
      return { error: 'CubLife needs ' + R.minPlayers + ' to ' + R.maxPlayers + ' players. The reader sits each card out, so one player can’t play alone.' };
    }
    const lower = names.map((n) => n.toLowerCase());
    if (new Set(lower).size !== lower.length) return { error: 'Give each player a different name so turns are clear.' };
    const mode = R.modes[opts.mode] ? opts.mode : 'full';
    const careerDeck = shuffle(cat.careers.map((c) => c.id), rng);
    // 4: "Pull out Market dip (M11). Shuffle the other life events."
    const eventDeck = shuffle(cat.events.map((e) => e.id), rng);
    const r1 = cat.reference[0].copies.slice();
    const r2 = cat.reference[1].copies.slice();
    const zones = { careerDeck, housingTable: cat.housing.map((h) => h.id), eventDeck, eventCurrent: [], eventOut: [], dipAside: [cat.marketDip.id], box: [] };
    const players = names.map((name, i) => {
      const career = careerDeck.shift(); // 1: "Everyone draws a Career card."
      const refs = [r1.shift()];          // R1 Grow it guide: "Keep this card all game."
      if (mode === 'express') refs.push(r2.shift()); // R2 Express round, for an Express game
      zones['p' + i] = [career].concat(refs);
      const c = cat.careers.find((x) => x.id === career);
      return {
        name, career, home: null,
        takeHome0: c.takeHome, goal: c.takeHome * R.goalMultiple,
        raise: 0, cash: 0, saved: 0, invested: 0, debt: 0, credit: R.startCredit, wellbeing: 0, wellbeing0: 0,
        monthly: { health: 0, renters: 0, car: 0 }, autoInvest: 0, autoSave: 0, g5: false, toSplit: 0
      };
    });
    zones.box = r1.concat(r2);
    const state = {
      schema: SCHEMA, version: STATE_VERSION, deckVersion: cat.version, rev: 0,
      id: Math.floor(rng() * 1e12).toString(36), mode, months: R.modes[mode].months, dipMonth: R.modes[mode].dipMonth,
      players, zones, phase: 'deal', month: 0, reader: 0,
      housingOrder: [], turn: 0, order: [], picks: {}, dip: {}, last: null, log: [], result: null
    };
    return { state };
  }

  // ---------- Money helpers ----------
  // Pad back: "Pay prices from Cash, then Saved, then put the rest on Debt."
  function payPrice(p, amt, first, out, note) {
    const order = first === 'saved' ? ['saved', 'cash'] : ['cash', 'saved'];
    let left = amt;
    const parts = {};
    order.forEach((k) => {
      const take = Math.min(p[k], left);
      if (take > 0) { p[k] -= take; left -= take; parts[k] = take; }
    });
    if (left > 0) { p.debt += left; parts.debt = left; }
    const from = Object.keys(parts).map((k) => money(parts[k]) + (k === 'debt' ? ' added to debt' : k === 'saved' ? ' from savings' : ' from ' + k));
    out.push({ k: 'pay', amt, parts, text: 'Paid ' + money(amt) + ' to the bank' + (note ? ' (' + note + ')' : '') + ': ' + from.join(', ') });
  }

  function applyOp(p, op, out, cat) {
    switch (op.op) {
      case 'gain': p[op.to] += op.amt; out.push({ k: op.to, amt: op.amt, text: '+' + money(op.amt) + ' ' + op.to + ' from the bank' }); break;
      case 'pay': payPrice(p, op.amt, op.first, out, op.first === 'saved' ? 'from savings first' : ''); break;
      case 'debt': p.debt += op.amt; out.push({ k: 'debt', amt: op.amt, text: '+' + money(op.amt) + ' debt' }); break;
      case 'wb': p.wellbeing += op.amt; out.push({ k: 'wellbeing', amt: op.amt, text: (op.amt > 0 ? '+' : '−') + Math.abs(op.amt) + ' wellbeing' }); break;
      case 'credit': p.credit += op.amt; out.push({ k: 'credit', amt: op.amt, text: (op.amt > 0 ? '+' : '−') + Math.abs(op.amt) + ' credit' }); break;
      case 'late': p.credit += cat.rules.lateCredit; out.push({ k: 'credit', amt: cat.rules.lateCredit, text: '−' + Math.abs(cat.rules.lateCredit) + ' credit (late or skipped bill)' }); break;
      case 'raise': p.raise += op.amt; out.push({ k: 'raise', amt: op.amt, text: 'Take-home +' + money(op.amt) + ' a month from next month' }); break;
      case 'monthly': p.monthly[op.box] = op.amt; out.push({ k: 'monthly', amt: op.amt, text: BOX_LABEL[op.box] + ' box checked: ' + money(op.amt) + ' a month from next month' }); break;
      case 'autoInvest': p.autoInvest += op.amt; out.push({ k: 'autoInvest', amt: op.amt, text: 'Auto-invest ' + money(op.amt) + ' a month from next month' }); break;
      case 'autoSave': p.autoSave += op.amt; out.push({ k: 'autoSave', amt: op.amt, text: 'Saves ' + money(op.amt) + ' a month from next month' }); break;
      case 'box': p.g5 = true; out.push({ k: 'g5', text: '4% savings box checked (G5)' }); break;
      case 'handler': HANDLERS[op.name](p, op, out); break;
      default: throw new Error('Unsupported effect ' + op.op);
    }
  }
  const BOX_LABEL = { health: 'Health plan (P7)', renters: "Renter's (P2)", car: 'Car (P4)' };

  const careerOf = (cat, p) => cat.careers.find((c) => c.id === p.career);
  const homeOf = (cat, p) => cat.housing.find((h) => h.id === p.home);
  function billsOf(cat, p) {
    const c = careerOf(cat, p);
    const h = homeOf(cat, p);
    return h.rent + h.power + h.gas + c.studentLoan;
  }
  const takeHomeOf = (cat, p) => careerOf(cat, p).takeHome + p.raise;

  // Score Pad: write this month's row for every player (month 0 = the Start row).
  function padRows(s, m) {
    s.players.forEach((p) => {
      p.pad = (p.pad || []).filter((r) => r.m !== m);
      p.pad.push({ m, cash: p.cash, saved: p.saved, invested: p.invested, debt: p.debt, credit: p.credit, wellbeing: p.wellbeing });
    });
  }

  // ---------- Month steps ----------
  // Guide side 1 step 1 "Get paid", step 2 "Bills pay themselves"; Pad back money rules.
  function startMonth(cat, s, m) {
    s.month = m;
    s.reader = (m - 1) % s.players.length; // "Take turns being the reader, going left."
    const rows = s.players.map((p, i) => {
      const takeHome = takeHomeOf(cat, p);
      const bills = billsOf(cat, p);
      const plans = p.monthly.health + p.monthly.renters + p.monthly.car;
      const row = { p: i, takeHome, bills, plans, changes: [] };
      if (bills > cat.rules.billsShare * takeHome) {
        p.wellbeing += cat.rules.overBillsWellbeing;
        row.over40 = true;
        row.changes.push({ k: 'wellbeing', amt: -1, text: '−1 wellbeing: rent + bills are over 40% of take-home' });
      }
      let available = takeHome - bills - plans;
      row.autoInvest = Math.min(p.autoInvest, Math.max(0, available));
      p.invested += row.autoInvest; available -= row.autoInvest;
      row.autoSave = Math.min(p.autoSave, Math.max(0, available));
      p.saved += row.autoSave; available -= row.autoSave;
      row.leftover = p.cash; // "Leftover cash joins next month's split."
      let toSplit = available + p.cash;
      p.cash = 0;
      if (toSplit < 0) {
        const out = [];
        payPrice(p, -toSplit, null, out, 'bills that pay cannot cover');
        row.changes.push(out[0]);
        toSplit = 0;
      }
      p.toSplit = toSplit;
      row.toSplit = toSplit;
      return row;
    });
    s.last = { type: 'payday', month: m, rows };
    s.phase = 'payday';
    s.log.push({ m, text: 'Month ' + m + ': everyone got paid. ' + s.players[s.reader].name + ' is the reader.' });
  }

  function seatsFrom(s, start, skipStart) {
    const n = s.players.length;
    const out = [];
    for (let k = skipStart ? 1 : 0; k < n; k++) out.push((start + k) % n);
    return out;
  }

  function resolveEvent(cat, s) {
    const card = cat.events.find((e) => e.id === s.zones.eventCurrent[0]);
    const rows = [];
    s.players.forEach((p, i) => {
      if (i === s.reader) { rows.push({ p: i, role: 'reader', changes: [] }); return; }
      const choice = s.picks[i];
      const correct = choice === card.answer;
      const changes = [];
      if (correct) card.win.forEach((op) => applyOp(p, op, changes, cat));
      else {
        applyOp(p, { op: 'wb', amt: cat.rules.wrongWellbeing }, changes, cat);
        (card.wrong[choice] || []).forEach((op) => applyOp(p, op, changes, cat));
      }
      rows.push({ p: i, role: 'picker', choice, correct, changes, why: correct ? '' : (card.why[choice] || '') });
    });
    s.zones.eventOut.push(s.zones.eventCurrent.shift()); // "...and sits that card out."
    s.last = { type: 'event', month: s.month, card: card.id, rows };
    s.phase = 'result';
    const winners = rows.filter((r) => r.correct).map((r) => s.players[r.p].name);
    s.log.push({ m: s.month, text: card.code + ' ' + card.title + ': ' + card.answer + ' wins. ' + (winners.length ? winners.join(', ') + ' picked it.' : 'Nobody picked it.') });
  }

  // Pad back: "Debt grows 2%. In months 3, 6, 9 and 12, investments grow 2%, and savings grow 1% if you checked the 4% box (G5)."
  function grow(cat, s) {
    const R = cat.rules;
    const growMonth = R.growMonths.includes(s.month);
    const rows = s.players.map((p, i) => {
      const row = { p: i, debt: Math.round(p.debt * R.debtGrowth), invested: 0, saved: 0 };
      p.debt += row.debt;
      if (growMonth) {
        row.invested = Math.round(p.invested * R.investGrowth);
        p.invested += row.invested;
        if (p.g5) { row.saved = Math.round(p.saved * R.savingsGrowth); p.saved += row.saved; }
      }
      return row;
    });
    s.last = { type: 'grow', month: s.month, growMonth, rows };
    padRows(s, s.month);
    s.phase = 'grow';
  }

  // Pad back: "HOW YOUR LIFE SCORE WORKS, OUT OF 1,000".
  function scorePlayer(cat, p) {
    const R = cat.rules;
    const mult = p.saved >= p.takeHome0 ? 1.5 : 1;
    const counted = p.saved + p.invested * mult;
    const parts = {
      savings: Math.round(clamp(counted / p.goal * 250, 0, 250)),
      credit: Math.round(clamp(125 + (p.credit - R.startCredit) * 2.5, 0, 250)),
      debt: clamp(250 - Math.floor(p.debt / 4), 0, 250), // "1 point for every $4 you owe": whole steps
      wellbeing: Math.round(clamp(p.wellbeing * 25, 0, 250))
    };
    return { parts, total: parts.savings + parts.credit + parts.debt + parts.wellbeing, mult, counted };
  }
  function finish(cat, s) {
    const scores = s.players.map((p) => scorePlayer(cat, p));
    const best = Math.max.apply(null, scores.map((x) => x.total));
    // The printed rules name no tie-breaker, so equal top scores share the win.
    const winners = scores.map((x, i) => (x.total === best ? i : -1)).filter((i) => i >= 0);
    s.result = { scores, best, winners };
    s.phase = 'end';
    s.last = null;
    s.log.push({ m: s.month, text: 'Match over. ' + winners.map((i) => s.players[i].name).join(' and ') + (winners.length > 1 ? ' tie' : ' wins') + ' with ' + best + '.' });
  }

  // ---------- Legal moves ----------
  // What the current decision is, who makes it and the allowed values. The UI renders only these.
  function legal(cat, s) {
    switch (s.phase) {
      case 'deal': return { type: 'CONFIRM_DEAL' };
      case 'housing': return { type: 'PICK_HOME', player: s.order[s.turn], homes: s.zones.housingTable.slice() };
      case 'payday': return { type: 'CONTINUE' };
      case 'budget': {
        const i = s.order[s.turn];
        const p = s.players[i];
        return { type: 'SUBMIT_BUDGET', player: i, total: p.toSplit, maxDebt: p.debt };
      }
      case 'draw': return { type: 'DRAW', player: s.reader, dip: s.month === s.dipMonth, deck: s.zones.eventDeck.length };
      case 'pick': {
        const card = cat.events.find((e) => e.id === s.zones.eventCurrent[0]);
        return { type: 'PICK', player: s.order[s.turn], choices: Object.keys(card.choices) };
      }
      case 'reveal': return { type: 'REVEAL', player: s.reader };
      case 'dip': return { type: 'DIP_CHOICE', player: s.order[s.turn], choices: ['hold', 'sell'] };
      case 'result': case 'grow': return { type: 'CONTINUE' };
      default: return { type: 'NONE' };
    }
  }

  const fail = (error) => ({ ok: false, error });
  const isWhole = (n) => Number.isInteger(n) && n >= 0;

  // Apply one command. Returns {ok, state} with a new state object, or {ok:false, error} and changes nothing.
  function apply(cat, state, cmd) {
    if (!cmd || typeof cmd.type !== 'string') return fail('Unknown move.');
    if (cmd.rev !== state.rev) return fail('That button was for an earlier step. The table has already moved on.');
    const L = legal(cat, state);
    if (cmd.type !== L.type) return fail('That move isn’t part of this step.');
    if ('player' in L && cmd.player !== L.player) {
      return fail('It’s ' + state.players[L.player].name + '’s turn for this step.');
    }
    const s = clone(state);
    const R = cat.rules;
    switch (cmd.type) {
      case 'CONFIRM_DEAL': {
        // 2: "Lowest take-home picks a Housing card first."
        s.order = s.players.map((p, i) => i).sort((a, b) => s.players[a].takeHome0 - s.players[b].takeHome0);
        s.turn = 0;
        s.phase = 'housing';
        s.log.push({ m: 0, text: 'Careers dealt: ' + s.players.map((p) => p.name + ' (' + careerOf(cat, p).title + ')').join(', ') + '.' });
        break;
      }
      case 'PICK_HOME': {
        if (!L.homes.includes(cmd.home)) return fail('That Housing card was already taken.');
        const p = s.players[cmd.player];
        const h = cat.housing.find((x) => x.id === cmd.home);
        const c = careerOf(cat, p);
        s.zones.housingTable.splice(s.zones.housingTable.indexOf(cmd.home), 1);
        s.zones['p' + cmd.player].push(cmd.home);
        p.home = cmd.home;
        // "Pay the move-in cost from start cash. Not enough? Put the rest on your Debt."
        p.cash = Math.max(0, c.startCash - h.moveIn);
        p.debt = Math.max(0, h.moveIn - c.startCash);
        p.wellbeing = p.wellbeing0 = h.wellbeing; // 3: "Your home card sets your starting wellbeing."
        s.log.push({ m: 0, text: p.name + ' picked ' + h.title + (p.debt ? ' and put ' + money(p.debt) + ' of the move-in on debt.' : '.') });
        s.turn++;
        if (s.turn >= s.order.length) { padRows(s, 0); startMonth(cat, s, 1); }
        break;
      }
      case 'CONTINUE': {
        if (s.phase === 'payday') { s.phase = 'budget'; s.order = seatsFrom(s, 0, false); s.turn = 0; s.last = null; }
        else if (s.phase === 'result') grow(cat, s);
        else if (s.phase === 'grow') { if (s.month >= s.months) finish(cat, s); else startMonth(cat, s, s.month + 1); }
        break;
      }
      case 'SUBMIT_BUDGET': {
        const b = { save: cmd.save, spend: cmd.spend, debt: cmd.debt, invest: cmd.invest };
        if (!Object.values(b).every(isWhole)) return fail('Use whole dollar amounts of $0 or more in all four piles.');
        const sum = b.save + b.spend + b.debt + b.invest;
        if (sum !== L.total) {
          return fail('The four piles add up to ' + money(sum) + ', but you have ' + money(L.total) + ' to split. ' +
            (sum < L.total ? 'Place the other ' + money(L.total - sum) + '.' : 'Take ' + money(sum - L.total) + ' back out.'));
        }
        if (b.debt > L.maxDebt) return fail('You only owe ' + money(L.maxDebt) + ', so the pay-debt pile can’t be more than that.');
        const p = s.players[cmd.player];
        p.saved += b.save; p.invested += b.invest; p.debt -= b.debt;
        p.cash = b.spend; // spend pile = this month's Cash (confirmed rule, RULES-MAP.md section 6)
        p.toSplit = 0;
        const changes = [];
        if (b.spend === 0) {
          p.wellbeing += R.zeroSpendWellbeing; // Guide side 1: "Put $0 in the spend pile? Lose 1 wellbeing."
          changes.push({ k: 'wellbeing', amt: -1, text: '−1 wellbeing: $0 in the spend pile' });
        }
        p.lastBudget = Object.assign({ month: s.month, changes }, b);
        s.log.push({ m: s.month, text: p.name + ' split ' + money(L.total) + ': save ' + money(b.save) + ', spend ' + money(b.spend) + ', pay debt ' + money(b.debt) + ', invest ' + money(b.invest) + '.' });
        s.turn++;
        if (s.turn >= s.order.length) { s.phase = 'draw'; s.order = []; s.turn = 0; }
        break;
      }
      case 'DRAW': {
        if (L.dip) {
          // Guide side 2: "Market dip: in month 11 (month 8 in Express), read it to everyone instead of drawing."
          s.zones.eventCurrent.push(s.zones.dipAside.shift());
          const rows = s.players.map((p, i) => {
            const loss = Math.round(p.invested * cat.marketDip.loss); // "Every investment loses 12%."
            p.invested -= loss;
            return { p: i, loss, changes: loss ? [{ k: 'invested', amt: -loss, text: '−' + money(loss) + ' invested (−12%)' }] : [] };
          });
          s.dip = { rows };
          s.order = seatsFrom(s, s.reader, false); // read to everyone: every player decides, reader included
          s.turn = 0;
          s.phase = 'dip';
          s.log.push({ m: s.month, text: s.players[s.reader].name + ' read Market dip to everyone. Investments lost 12%.' });
        } else {
          if (!s.zones.eventDeck.length) return fail('The life event deck is empty.');
          s.zones.eventCurrent.push(s.zones.eventDeck.shift());
          s.order = seatsFrom(s, s.reader, true); // everyone else picks, going left from the reader
          s.turn = 0;
          s.picks = {};
          s.phase = 'pick';
        }
        break;
      }
      case 'PICK': {
        if (!L.choices.includes(cmd.choice)) return fail('Pick one of the letters on the card.');
        s.picks[cmd.player] = cmd.choice;
        s.turn++;
        if (s.turn >= s.order.length) s.phase = 'reveal';
        break;
      }
      case 'REVEAL': resolveEvent(cat, s); s.order = []; s.turn = 0; break;
      case 'DIP_CHOICE': {
        if (!L.choices.includes(cmd.choice)) return fail('Choose hold or sell.');
        const p = s.players[cmd.player];
        const row = s.dip.rows[cmd.player];
        row.choice = cmd.choice;
        if (cmd.choice === 'sell') {
          // "Selling in a dip locks in the loss." Sold investments move to Saved after the drop (confirmed rule, RULES-MAP.md section 6).
          row.moved = p.invested;
          p.saved += p.invested;
          p.invested = 0;
          if (row.moved) row.changes.push({ k: 'saved', amt: row.moved, text: 'Sold: ' + money(row.moved) + ' moved from invested to saved' });
        } else if (p.invested) row.changes.push({ k: 'invested', amt: 0, text: 'Held ' + money(p.invested) + ' invested' });
        s.turn++;
        if (s.turn >= s.order.length) {
          s.zones.eventOut.push(s.zones.eventCurrent.shift());
          s.last = { type: 'dip', month: s.month, card: cat.marketDip.id, rows: s.dip.rows };
          s.dip = {};
          s.order = []; s.turn = 0;
          s.phase = 'result';
        }
        break;
      }
      default: return fail('Unknown move.');
    }
    s.rev++;
    const problems = validateState(cat, s);
    if (problems.length) return fail('Rules check failed: ' + problems[0]);
    return { ok: true, state: s };
  }

  // ---------- State validation (saves and every accepted move) ----------
  function validateState(cat, s) {
    const errors = [];
    if (!s || s.schema !== SCHEMA) return ['This is not a CubLife Pocket Edition match.'];
    if (s.version !== STATE_VERSION) return ['This save is from a different version of the game (' + s.version + ').'];
    if (s.deckVersion !== cat.version) return ['This save uses a different card pack (' + s.deckVersion + ').'];
    if (!Array.isArray(s.players) || s.players.length < cat.rules.minPlayers || s.players.length > cat.rules.maxPlayers) return ['The player list is damaged.'];
    const { instances } = index(cat);
    const where = {};
    const zoneNames = ['careerDeck', 'housingTable', 'eventDeck', 'eventCurrent', 'eventOut', 'dipAside', 'box'].concat(s.players.map((p, i) => 'p' + i));
    Object.keys(s.zones || {}).forEach((z) => { if (!zoneNames.includes(z)) errors.push('Unknown card zone ' + z); });
    zoneNames.forEach((z) => {
      const list = (s.zones || {})[z];
      if (!Array.isArray(list)) { errors.push('Missing card zone ' + z); return; }
      list.forEach((id) => {
        if (!instances[id]) errors.push('Unknown card ' + id + ' in ' + z);
        else if (where[id]) errors.push(id + ' is in both ' + where[id] + ' and ' + z);
        else where[id] = z;
      });
    });
    Object.keys(instances).forEach((id) => { if (!where[id]) errors.push(id + ' is missing from every zone'); });
    s.players.forEach((p, i) => {
      const z = (s.zones || {})['p' + i] || [];
      if (!z.includes(p.career)) errors.push(p.name + '’s career card is not in front of them');
      if (p.home && !z.includes(p.home)) errors.push(p.name + '’s home card is not in front of them');
      ['cash', 'saved', 'invested', 'debt', 'credit', 'wellbeing', 'toSplit'].forEach((k) => {
        if (!Number.isFinite(p[k])) errors.push(p.name + ' has a damaged ' + k + ' value');
      });
      ['cash', 'saved', 'invested', 'debt'].forEach((k) => { if (p[k] < 0) errors.push(p.name + ' has negative ' + k); });
    });
    if (s.zones && s.zones.eventCurrent.length > 1) errors.push('More than one life event is face up.');
    const phases = ['deal', 'housing', 'payday', 'budget', 'draw', 'pick', 'reveal', 'dip', 'result', 'grow', 'end'];
    if (!phases.includes(s.phase)) errors.push('Unknown step ' + s.phase);
    if (['pick', 'reveal'].includes(s.phase) && !(s.zones.eventCurrent[0] || '').startsWith('EV-') ) errors.push('No life event is face up.');
    return errors;
  }

  const api = { SCHEMA, STATE_VERSION, money, validateCatalog, validateState, createMatch, apply, legal, scorePlayer, billsOf, takeHomeOf, careerOf, homeOf, index, shuffle, HANDLERS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.CubRules = api;
})(this);
