// Tests for the CubLife Pocket Edition card game engine. Run: node tools/cardgame-test.js
'use strict';
const assert = require('assert');
const cat = require('../cardgame/catalog.js');
const E = require('../cardgame/engine.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.log('FAIL ' + name + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n     ')); process.exitCode = 1; }
}
function seeded(seed) { // mulberry32
  let a = seed >>> 0;
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function go(s, cmd) {
  const r = E.apply(cat, s, Object.assign({ rev: s.rev }, cmd));
  if (!r.ok) throw new Error('Rejected ' + JSON.stringify(cmd) + ': ' + r.error);
  return r.state;
}
// Build a match with chosen careers (seat order) for hand-checked cases.
function fixed(careers, opts) {
  const s = E.createMatch(cat, Object.assign({ names: careers.map((c, i) => 'P' + (i + 1)) }, opts || {}), seeded(7)).state;
  const all = cat.careers.map((c) => c.id);
  s.zones.careerDeck = all.filter((id) => !careers.includes(id));
  careers.forEach((id, i) => {
    s.zones['p' + i] = [id].concat(s.zones['p' + i].slice(1));
    const c = cat.careers.find((x) => x.id === id);
    Object.assign(s.players[i], { career: id, takeHome0: c.takeHome, goal: c.takeHome * 7 });
  });
  assert.deepStrictEqual(E.validateState(cat, s), []);
  return s;
}
function budgetAll(s, fn) {
  while (s.phase === 'budget') {
    const L = E.legal(cat, s);
    const b = fn ? fn(s.players[L.player], L) : { save: L.total - 10 * (L.total >= 10), spend: L.total >= 10 ? 10 : 0, debt: 0, invest: 0 };
    s = go(s, Object.assign({ type: 'SUBMIT_BUDGET', player: L.player }, b));
  }
  return s;
}

test('catalog validates: 73 cards, every effect supported', () => {
  assert.deepStrictEqual(E.validateCatalog(cat), []);
  assert.strictEqual(Object.keys(E.index(cat).instances).length, 73);
});

test('catalog validation catches a bad card', () => {
  const bad = JSON.parse(JSON.stringify(cat));
  bad.events[0].answer = 'D';
  bad.events[1].win = [{ op: 'teleport' }];
  bad.events.push(bad.events[2]);
  const errs = E.validateCatalog(bad);
  assert(errs.some((e) => /answer D/.test(e)));
  assert(errs.some((e) => /unsupported effect/.test(e)));
  assert(errs.some((e) => /Duplicate/.test(e)));
});

test('setup: player count, names, zones', () => {
  assert(E.createMatch(cat, { names: ['Solo'] }, Math.random).error);
  assert(E.createMatch(cat, { names: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, Math.random).error);
  assert(E.createMatch(cat, { names: ['Sam', 'sam'] }, Math.random).error);
  const s = E.createMatch(cat, { names: ['A', 'B', 'C'], mode: 'express' }, seeded(1)).state;
  assert.deepStrictEqual(E.validateState(cat, s), []);
  assert.strictEqual(s.zones.eventDeck.length, 44);
  assert.deepStrictEqual(s.zones.dipAside, ['EV-M11']);
  assert.strictEqual(s.zones.p0.length, 3); // career + R1 + R2 (Express)
  assert.strictEqual(s.months, 9); assert.strictEqual(s.dipMonth, 8);
});

// Hand walk-through of an opening (see README "Rules map"):
// P1 Barista (take-home 1,917, start cash 800), P2 Nurse (5,543, 1,500), P3 Electrician (3,245, 1,100).
// Housing order by lowest take-home: P1, P3, P2.
// P1 Live at home: move-in 0, cash 800, bills 300+0+120+0 = 420 (22%), wellbeing 4, split 1,497 + 800 = 2,297.
// P3 Rent a room: move-in 900 from 1,100 -> cash 200; bills 900+40+100+0 = 1,040 (32%); split 2,205 + 200 = 2,405.
// P2 Luxury living: move-in 2,100 > 1,500 -> cash 0, debt 600; bills 1,850+170+80+350 = 2,450 (44% > 40%: -1 wb -> 4);
//    split 5,543 - 2,450 = 3,093.
test('hand-checked opening turn', () => {
  let s = fixed(['CAR-1', 'CAR-7', 'CAR-4']);
  s = go(s, { type: 'CONFIRM_DEAL' });
  assert.deepStrictEqual(s.order, [0, 2, 1]);
  const bad = E.apply(cat, s, { type: 'PICK_HOME', rev: s.rev, player: 1, home: 'HOME-1' });
  assert(!bad.ok && /P1/.test(bad.error));
  s = go(s, { type: 'PICK_HOME', player: 0, home: 'HOME-1' });
  const taken = E.apply(cat, s, { type: 'PICK_HOME', rev: s.rev, player: 2, home: 'HOME-1' });
  assert(!taken.ok && /taken/.test(taken.error));
  s = go(s, { type: 'PICK_HOME', player: 2, home: 'HOME-2' });
  s = go(s, { type: 'PICK_HOME', player: 1, home: 'HOME-8' });
  assert.strictEqual(s.phase, 'payday'); assert.strictEqual(s.month, 1); assert.strictEqual(s.reader, 0);
  const [a, b, c] = s.players;
  assert.strictEqual(a.toSplit, 2297); assert.strictEqual(a.wellbeing, 4); assert.strictEqual(a.debt, 0);
  assert.strictEqual(c.toSplit, 2405); assert.strictEqual(c.wellbeing, 4);
  assert.strictEqual(b.toSplit, 3093); assert.strictEqual(b.debt, 600); assert.strictEqual(b.wellbeing, 4);
  assert(s.last.rows[1].over40 && !s.last.rows[0].over40);
  s = go(s, { type: 'CONTINUE' });
  // budget: wrong sum, too much debt, then good
  let r = E.apply(cat, s, { type: 'SUBMIT_BUDGET', rev: s.rev, player: 0, save: 1000, spend: 0, debt: 0, invest: 0 });
  assert(!r.ok && /Place the other \$1,297/.test(r.error));
  s = go(s, { type: 'SUBMIT_BUDGET', player: 0, save: 2000, spend: 97, debt: 0, invest: 200 });
  r = E.apply(cat, s, { type: 'SUBMIT_BUDGET', rev: s.rev, player: 1, save: 0, spend: 0, debt: 700, invest: 2393 });
  assert(!r.ok && /only owe \$600/.test(r.error));
  s = go(s, { type: 'SUBMIT_BUDGET', player: 1, save: 1000, spend: 0, debt: 600, invest: 1493 });
  assert.strictEqual(s.players[1].wellbeing, 3); // $0 spend
  s = go(s, { type: 'SUBMIT_BUDGET', player: 2, save: 2400, spend: 5, debt: 0, invest: 0 });
  assert.strictEqual(s.phase, 'draw');
  // Force C3 Payday loan to the top. Reader P1 sits out; P2 then P3 pick, going left.
  s.zones.eventDeck.splice(s.zones.eventDeck.indexOf('EV-C3'), 1); s.zones.eventDeck.unshift('EV-C3');
  const wrongReader = E.apply(cat, s, { type: 'DRAW', rev: s.rev, player: 1 });
  assert(!wrongReader.ok);
  s = go(s, { type: 'DRAW', player: 0 });
  assert.deepStrictEqual(s.order, [1, 2]);
  s = go(s, { type: 'PICK', player: 1, choice: 'C' });
  s = go(s, { type: 'PICK', player: 2, choice: 'A' });
  s = go(s, { type: 'REVEAL', player: 0 });
  // P2 wins: pay $300 from savings (1,000 -> 700). P3 wrong: -1 wb, owe $375.
  assert.strictEqual(s.players[1].saved, 700);
  assert.strictEqual(s.players[2].wellbeing, 3); assert.strictEqual(s.players[2].debt, 375);
  assert.strictEqual(s.players[0].wellbeing, 4); // reader sat out
  assert.deepStrictEqual(s.zones.eventOut, ['EV-C3']);
  s = go(s, { type: 'CONTINUE' }); // grow: debt +2%: 375 -> 383 (7.5 rounds to 8)
  assert.strictEqual(s.players[2].debt, 383);
  s = go(s, { type: 'CONTINUE' });
  assert.strictEqual(s.month, 2); assert.strictEqual(s.reader, 1);
  // P1 had 97 cash left: joins month 2 split
  assert.strictEqual(s.players[0].toSplit, 1497 + 97);
});

// Endgame by hand: Nurse take-home 5,543 -> goal 38,801. Saved 6,000 (>= 5,543) so invested counts 1.5x:
// 6,000 + 3,000 x 1.5 = 10,500 -> 10,500 / 38,801 x 250 = 67.65 -> 68. Credit 670 -> 125 + 20 x 2.5 = 175.
// Debt 400 -> 250 - 100 = 150. Wellbeing 6 -> 150. Total 543.
test('hand-checked Life Score', () => {
  const p = { takeHome0: 5543, goal: 38801, saved: 6000, invested: 3000, credit: 670, debt: 400, wellbeing: 6 };
  const sc = E.scorePlayer(cat, p);
  assert.deepStrictEqual(sc.parts, { savings: 68, credit: 175, debt: 150, wellbeing: 150 });
  assert.strictEqual(sc.total, 543);
  const q = Object.assign({}, p, { saved: 5000 }); // under 1 month: invested counts 1x
  assert.strictEqual(E.scorePlayer(cat, q).parts.savings, Math.round(8000 / 38801 * 250));
  const capped = E.scorePlayer(cat, { takeHome0: 1917, goal: 13419, saved: 99999, invested: 0, credit: 900, debt: 5000, wellbeing: 12 });
  assert.deepStrictEqual(capped.parts, { savings: 250, credit: 250, debt: 0, wellbeing: 250 });
});

test('stale, repeated and out-of-turn moves change nothing', () => {
  let s = fixed(['CAR-1', 'CAR-2']);
  const before = JSON.stringify(s);
  const s2 = go(s, { type: 'CONFIRM_DEAL' });
  const again = E.apply(cat, s2, { type: 'CONFIRM_DEAL', rev: s.rev }); // double click with the old rev
  assert(!again.ok);
  assert.strictEqual(JSON.stringify(s), before); // inputs are never mutated
  assert(!E.apply(cat, s2, { type: 'DRAW', rev: s2.rev, player: 0 }).ok);
});

test('Sprained ankle uses the Health plan box; payment order Cash, Saved, Debt', () => {
  const p = { cash: 50, saved: 100, debt: 0, monthly: { health: 0 } };
  const out = [];
  E.HANDLERS.healthPlanPrice(p, { insured: 800, uninsured: 2000 }, out);
  assert.deepStrictEqual([p.cash, p.saved, p.debt], [0, 0, 1850]);
  const q = { cash: 0, saved: 1000, debt: 0, monthly: { health: 90 } };
  E.HANDLERS.healthPlanPrice(q, { insured: 200, uninsured: 400 }, []);
  assert.strictEqual(q.saved, 800);
});

test('saved state gives the same next draw after a reload', () => {
  let s = fixed(['CAR-3', 'CAR-5', 'CAR-6']);
  s = go(s, { type: 'CONFIRM_DEAL' });
  s.order.forEach(() => { const L = E.legal(cat, s); s = go(s, { type: 'PICK_HOME', player: L.player, home: L.homes[0] }); });
  s = budgetAll(go(s, { type: 'CONTINUE' }));
  const saved = JSON.stringify(s);
  const a = go(JSON.parse(saved), { type: 'DRAW', player: 0 });
  const b = go(JSON.parse(saved), { type: 'DRAW', player: 0 });
  assert.strictEqual(a.zones.eventCurrent[0], b.zones.eventCurrent[0]);
  // pending picks survive a reload and the result applies once
  let c = go(a, { type: 'PICK', player: 1, choice: 'A' });
  c = JSON.parse(JSON.stringify(c));
  assert.strictEqual(c.picks[1], 'A'); assert.strictEqual(c.phase, 'pick');
  c = go(c, { type: 'PICK', player: 2, choice: 'B' });
  const revealed = go(c, { type: 'REVEAL', player: 0 });
  assert(!E.apply(cat, revealed, { type: 'REVEAL', rev: c.rev, player: 0 }).ok);
});

test('corrupt and incompatible saves are rejected', () => {
  const s = fixed(['CAR-1', 'CAR-2']);
  const dup = JSON.parse(JSON.stringify(s)); dup.zones.box.push('EV-E1');
  assert(E.validateState(cat, dup).some((e) => /both/.test(e)));
  const gone = JSON.parse(JSON.stringify(s)); gone.zones.eventDeck.pop();
  assert(E.validateState(cat, gone).some((e) => /missing/.test(e)));
  assert(E.validateState(cat, Object.assign({}, s, { version: 99 })).length);
  assert(E.validateState(cat, Object.assign({}, s, { deckVersion: 'old' })).length);
  assert(E.validateState(cat, { hello: 1 }).length);
});

test('ties share the win', () => {
  let s = fixed(['CAR-1', 'CAR-2']);
  s.phase = 'grow'; s.month = 12;
  s.players.forEach((p, i) => { p.home = 'HOME-' + (i + 1); s.zones.housingTable.splice(s.zones.housingTable.indexOf(p.home), 1); s.zones['p' + i].push(p.home); Object.assign(p, { saved: 0, invested: 0, debt: 0, credit: 650, wellbeing: 4 }); });
  s = go(s, { type: 'CONTINUE' });
  assert.strictEqual(s.phase, 'end');
  assert.deepStrictEqual(s.result.winners, [0, 1]);
});

// Fuzz: random full matches through legal moves only.
function randomMatch(seed, mode) {
  const rng = seeded(seed);
  const n = 2 + Math.floor(rng() * 5);
  let s = E.createMatch(cat, { names: Array.from({ length: n }, (x, i) => 'N' + i), mode }, rng).state;
  let steps = 0;
  const dipSeen = [];
  while (s.phase !== 'end' && steps++ < 2000) {
    const L = E.legal(cat, s);
    const cmd = { type: L.type };
    if ('player' in L) cmd.player = L.player;
    if (L.type === 'PICK_HOME') cmd.home = L.homes[Math.floor(rng() * L.homes.length)];
    if (L.type === 'PICK') cmd.choice = L.choices[Math.floor(rng() * L.choices.length)];
    if (L.type === 'DIP_CHOICE') cmd.choice = rng() < 0.5 ? 'hold' : 'sell';
    if (L.type === 'DRAW' && L.dip) dipSeen.push(s.month);
    if (L.type === 'SUBMIT_BUDGET') {
      let left = L.total;
      cmd.debt = Math.min(L.maxDebt, Math.floor(rng() * (left + 1))); left -= cmd.debt;
      cmd.spend = Math.floor(rng() * (left + 1)); left -= cmd.spend;
      cmd.invest = Math.floor(rng() * (left + 1)); left -= cmd.invest;
      cmd.save = left;
    }
    // occasionally throw a stale duplicate at the engine
    if (rng() < 0.1) assert(!E.apply(cat, s, Object.assign({}, cmd, { rev: s.rev - 1 })).ok);
    s = go(s, cmd);
    assert.deepStrictEqual(E.validateState(cat, JSON.parse(JSON.stringify(s))), []);
  }
  return { s, dipSeen };
}
test('400 random full matches (full and Express) finish cleanly', () => {
  for (let i = 0; i < 400; i++) {
    const mode = i % 2 ? 'express' : 'full';
    const { s, dipSeen } = randomMatch(1000 + i, mode);
    assert.strictEqual(s.phase, 'end');
    assert.strictEqual(s.month, s.months);
    assert.deepStrictEqual(dipSeen, [mode === 'full' ? 11 : 8]);
    assert.strictEqual(s.zones.eventOut.length, s.months); // months - 1 drawn events + Market dip
    assert.strictEqual(s.zones.eventDeck.length, 44 - (s.months - 1));
    s.result.scores.forEach((sc) => { assert(sc.total >= 0 && sc.total <= 1000); });
  }
});

test('every life event resolves for every choice', () => {
  cat.events.forEach((e) => {
    Object.keys(e.choices).forEach((letter) => {
      let s = fixed(['CAR-8', 'CAR-1']);
      s = go(s, { type: 'CONFIRM_DEAL' });
      s = go(s, { type: 'PICK_HOME', player: 1, home: 'HOME-1' });
      s = go(s, { type: 'PICK_HOME', player: 0, home: 'HOME-5' });
      s = budgetAll(go(s, { type: 'CONTINUE' }));
      s.zones.eventDeck.splice(s.zones.eventDeck.indexOf(e.id), 1); s.zones.eventDeck.unshift(e.id);
      s = go(s, { type: 'DRAW', player: 0 });
      s = go(s, { type: 'PICK', player: 1, choice: letter });
      const before = JSON.parse(JSON.stringify(s.players[1]));
      s = go(s, { type: 'REVEAL', player: 0 });
      const after = s.players[1];
      const row = s.last.rows[1];
      if (letter === e.answer) assert(row.correct);
      else assert.strictEqual(after.wellbeing <= before.wellbeing - 1 || after.wellbeing === before.wellbeing - 1, true);
      assert(row.changes.length || (letter === e.answer && e.win.length === 0));
    });
  });
});

test('Score Pad rows: a Start row after housing and one row per month', () => {
  let s = fixed(['CAR-8', 'CAR-1']);
  s = go(s, { type: 'CONFIRM_DEAL' });
  s = go(s, { type: 'PICK_HOME', player: 1, home: 'HOME-1' });
  assert(!s.players[0].pad, 'no rows before every home is picked');
  s = go(s, { type: 'PICK_HOME', player: 0, home: 'HOME-5' });
  s.players.forEach((p) => { assert.deepStrictEqual(p.pad.map((r) => r.m), [0]); assert.strictEqual(p.pad[0].debt, p.debt); });
  s = budgetAll(go(s, { type: 'CONTINUE' }));
  s = go(s, { type: 'DRAW', player: 0 });
  s = go(s, { type: 'PICK', player: 1, choice: 'A' });
  s = go(s, { type: 'REVEAL', player: 0 });
  s = go(s, { type: 'CONTINUE' }); // grow
  s.players.forEach((p) => {
    assert.deepStrictEqual(p.pad.map((r) => r.m), [0, 1]);
    const r = p.pad[1];
    ['cash', 'saved', 'invested', 'debt', 'credit', 'wellbeing'].forEach((k) => assert.strictEqual(r[k], p[k]));
  });
  assert.deepStrictEqual(E.validateState(cat, s), []);
});

console.log('\n' + passed + ' passed' + (process.exitCode ? ', some FAILED' : ''));
