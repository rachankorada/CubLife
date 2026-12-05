// CubLife balance test (GDD section 16): plays N games per career with five bot strategies.
// Usage: node tools/sim.js [gamesPerCareer=1000]
'use strict';
const E = require('../game/engine.js');

const N = Number(process.argv[2]) || 1000;

function starred(g, id) {
  const best = E.eventBest(g, id);
  const choices = E.eventChoices(g, id);
  let pick = null, top = -1;
  for (const c of choices) if ((best[c.k] || 0) > top) { top = best[c.k] || 0; pick = c.k; }
  return top > 0 ? pick : choices[choices.length - 1].k;
}
function funnest(g, id) {
  // Try each choice on a copy and keep the one that raises Wellbeing most.
  let pick = null, top = -Infinity;
  for (const c of E.eventChoices(g, id)) {
    const copy = JSON.parse(JSON.stringify(g));
    E.act(copy, c.k);
    const wb = copy.wb - g.wb + (copy.rec.some((r) => r.kind === 'wb' && r.amount > 0) ? 5 : 0);
    if (wb > top) { top = wb; pick = c.k; }
  }
  return pick;
}

const bots = {
  Saver: {
    housing: () => 'roommates',
    budget: (g) => (g.card + g.other > 0 ? { savings: 30, extra: 60, wants: 10 } : { savings: 60, extra: 30, wants: 10, invest: g.month >= E.R.investUnlockMonth ? 30 : 0 }),
    choose: starred
  },
  Spender: {
    housing: () => 'onebed',
    budget: () => ({ wants: 80, savings: 20 }),
    choose: funnest
  },
  Random: {
    housing: (g) => ['roommates', 'studio', 'onebed'][Math.floor(Math.random() * 3)],
    budget: () => ({ savings: Math.random(), wants: Math.random(), extra: Math.random(), invest: Math.random() }),
    choose: (g, id) => { const c = E.eventChoices(g, id); return c[Math.floor(Math.random() * c.length)].k; }
  },
  Balanced: {
    housing: (g) => {
      const opts = E.enter(g).options;
      const ok = opts.filter((o) => o.rentPct <= 30 && o.leftover > 400);
      return ok.length ? ok[ok.length > 1 ? 1 : 0].id : 'roommates';
    },
    budget: (g) => {
      // 50/30/20 of the whole paycheck: wants up to 30% of take-home, the rest to savings/debt/investing.
      const v = E.enter(g);
      const left = v.leftover;
      if (left <= 0) return { savings: 100 };
      const wantsAmt = Math.max(0, Math.min(left * 0.6, 0.3 * v.takeHome - v.bills.wants));
      const rest = left - wantsAmt;
      const debt = g.card + g.other > 0 ? Math.min(rest * 0.6, g.card + g.other) : 0;
      const inv = g.month >= E.R.investUnlockMonth ? (rest - debt) * 0.4 : 0;
      const sav = rest - debt - inv;
      return { wants: wantsAmt, extra: debt, invest: inv, savings: sav };
    },
    choose: starred
  },
  Panic: {
    housing: () => 'roommates',
    budget: (g) => bots.Balanced.budget(g),
    choose: (g, id) => (id === 'G3' ? 'A' : id === 'D8' ? 'A' : starred(g, id))
  }
};

function play(bot, careerIdx, seed) {
  // Force the career by searching seeds whose draw lands on it.
  let g;
  for (let s = seed; ; s++) { g = E.newGame({ seed: s }); if (g.careerId === E.C.careers[careerIdx].id) break; }
  let guard = 0;
  while (!g.done && guard++ < 2000) {
    const st = E.current(g);
    E.enter(g);
    if (!E.needsInput(g)) { E.act(g, null); continue; }
    if (st.s === 'housing') E.act(g, bot.housing(g));
    else if (st.s === 'budget') E.act(g, bot.budget(g));
    else if (st.s === 'event') E.act(g, bot.choose(g, st.id));
  }
  return g;
}

const results = {};
const problems = [];
const t0 = Date.now();
for (const [name, bot] of Object.entries(bots)) {
  results[name] = {};
  for (let ci = 0; ci < E.C.careers.length; ci++) {
    let sum = 0;
    const parts = { nw: 0, cs: 0, wb: 0, sp: 0 };
    for (let i = 0; i < N; i++) {
      const g = play(bot, ci, 1 + i * 7919 + ci * 104729);
      sum += g.final.life;
      for (const k in parts) parts[k] += g.final.parts[k];
      if (g.savings < 0 || g.cs < 300 || g.cs > 850) problems.push(`${name}/${g.careerId}: savings ${g.savings}, cs ${g.cs}`);
      if (i === 0) {
        const rec = { seed: g.seed, actions: g.actions, lifeScore: g.final.life };
        const v = E.verify(rec);
        if (!v.ok) problems.push(`${name}/${g.careerId}: replay mismatch ${JSON.stringify(v)}`);
      }
    }
    const c = E.C.careers[ci].id;
    results[name][c] = { avg: Math.round(sum / N), parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v / N)])) };
  }
}

const careers = E.C.careers.map((c) => c.id);
console.log(`\n${N} games per career per bot (${((Date.now() - t0) / 1000).toFixed(1)}s)\n`);
console.log('bot'.padEnd(10) + careers.map((c) => c.slice(0, 9).padStart(10)).join('') + '      avg');
const avgOf = (name) => Math.round(careers.reduce((s, c) => s + results[name][c].avg, 0) / careers.length);
for (const name of Object.keys(bots)) {
  console.log(name.padEnd(10) + careers.map((c) => String(results[name][c].avg).padStart(10)).join('') + String(avgOf(name)).padStart(9));
}
console.log('\nBalanced bot score parts (nw / cs / wb / sp):');
for (const c of careers) { const p = results.Balanced[c].parts; console.log('  ' + c.padEnd(12) + [p.nw, p.cs, p.wb, p.sp].join(' / ')); }

// Pass conditions (GDD section 16).
const bal = avgOf('Balanced');
const checks = [
  ['Balanced averages 750-900 in every career', careers.every((c) => results.Balanced[c].avg >= 750 && results.Balanced[c].avg <= 900)],
  ['No career differs from the Balanced average by more than 60', careers.every((c) => Math.abs(results.Balanced[c].avg - bal) <= 60)],
  ['Saver does not beat Balanced by more than 50', avgOf('Saver') - bal <= 50],
  ['Spender averages under 450', avgOf('Spender') < 450],
  ['No negative Savings or credit score outside 300-850, replays match', problems.length === 0]
];
console.log('\nPass conditions:');
for (const [label, ok] of checks) console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}`);
if (problems.length) console.log('\nProblems:\n  ' + problems.slice(0, 10).join('\n  '));
