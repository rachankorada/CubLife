// CubLife rules engine (GDD sections 4, 5, 9, 11).
// Pure game rules with a seeded RNG. The same file runs in the browser and in Node (score check, balance tests):
// a finished game can be replayed exactly from its seed and recorded actions.
(function (root, factory) {
  if (typeof module !== 'undefined') {
    module.exports = factory({
      careers: require('./content/careers.js'),
      housing: require('./content/housing.js'),
      lessons: require('./content/lessons.js'),
      events: require('./content/events.js'),
      quiz: require('./content/quiz.js')
    });
  } else {
    root.CubEngine = factory(root.CubContent);
  }
})(this, function (C) {
  'use strict';

  // ---------- Rates and rules (GDD section 5) ----------
  const R = {
    savingsApr: 0.04,
    cardApr: 0.24,
    cardMinPct: 0.03,
    cardMinFloor: 35,
    cardLimit: 1500,
    cardLimitRaised: 2500,
    onTimeForRaise: 6,
    studentApr: 0.065,
    carApr: 0.099,
    cdApr: 0.05,
    lateFee: 35,
    missedCs: -60,
    buffer: 100,
    stdDeduction: 16100,
    brackets: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [Infinity, 0.37]],
    ss: 0.062,
    medicare: 0.0145,
    marketMean: 0.007,
    marketSd: 0.04,
    dipMonth: 11,
    dip: -0.12,
    recovery: 0.06,
    secondCardChance: 0.3,
    startCs: 670,
    // Balance tuning (GDD section 16).
    investUnlockMonth: 8,   // month the investing slider unlocks
    wbBase: 'leftover',     // fun money measured as % of 'takehome' or of 'leftover' (money left after bills)
    wbBands: [12, 25, 35, 50], // fun-money % cutoffs for Wellbeing -8 / -3 / +3 / +5 / +6
  };

  const r2 = (n) => Math.round(n * 100) / 100;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  // ---------- Seeded RNG (mulberry32), state lives in the game so saves resume exactly ----------
  function nextRand(state) {
    let t = (state + 0x6D2B79F5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return [t, ((x ^ (x >>> 14)) >>> 0) / 4294967296];
  }
  function rand(g) {
    const [s, v] = nextRand(g.rng);
    g.rng = s;
    return v;
  }
  function makeMarket(seed) {
    let s = (seed ^ 0x9E3779B9) >>> 0;
    const u = () => { const [ns, v] = nextRand(s); s = ns; return v; };
    const out = [];
    for (let m = 1; m <= 12; m++) {
      const z = Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
      out.push(Math.round((R.marketMean + R.marketSd * z) * 10000) / 10000);
    }
    out[R.dipMonth - 1] = R.dip;
    out[11] = R.recovery;
    return out;
  }

  // ---------- Taxes ----------
  function annualFedTax(annualGross) {
    let ti = Math.max(0, annualGross - R.stdDeduction);
    let tax = 0, prev = 0;
    for (const [top, rate] of R.brackets) {
      if (ti <= prev) break;
      tax += (Math.min(ti, top) - prev) * rate;
      prev = top;
    }
    return tax;
  }
  function careerGross(career) {
    return career.salary ? career.salary / 12 : career.hourly * career.hours * 52 / 12;
  }
  function takeHomeFor(gross) {
    return gross - annualFedTax(gross * 12) / 12 - gross * (R.ss + R.medicare);
  }

  function chapterFor(m) { return C.lessons.chapters.find((c) => c.months.includes(m)); }
  function eventById(id) { return C.events.find((e) => e.id === id); }
  function resolve(v, g) { return typeof v === 'function' ? v(g) : v; }

  // ---------- Game creation ----------
  function newGame(opts) {
    const seed = (opts.seed >>> 0) || ((Math.random() * 4294967295) >>> 0);
    const g = {
      v: 1,
      seed,
      gameId: opts.gameId || ('g_' + seed.toString(36)),
      playerId: opts.playerId || null,
      nickname: opts.nickname || '',
      gameNumber: opts.gameNumber || 1,
      test: !!opts.test,      // test-mode game: never posted or logged
      startedAt: opts.now || Date.now(),
      rng: seed,
      market: makeMarket(seed),
      careerId: null,
      housingId: null,
      month: 0,
      queue: [{ s: 'career' }, { s: 'housing' }],
      qi: 0,
      view: null,
      actions: [],
      // money
      cash: 0, savings: 0, card: 0, cardLimit: R.cardLimit, cardApr: R.cardApr,
      student: 0, studentPay: 0, car: 0, carPay: 0, carValue: 0, carDepRate: 0, other: 0,
      investments: 0, crypto: 0, cryptoMult: 1, cd: 0,
      cs: R.startCs, wb: 50, minCs: R.startCs,
      // pay
      pay: { rateAdd: 0, mult: 1, k401: 0, investRaise: 0 },
      // rules state
      rec: [], sched: [], used: [], flags: {}, log: [], hist: [], notes: [],
      sp: 0, spAvail: 0, extraPaid: 0, onTime: 0, greenMonths: 0, wbAlways50: true,
      taxOwed: 0, sideIncome: 0, wantsCap: null, missed: false, newAccount: false,
      monthTakeHome: 0, monthWants: 0, monthInvest: 0, monthSave: 0, needBills: 0,
      final: null, done: false
    };
    // Career draw (slot machine) is the first random draw of the game.
    const career = C.careers[Math.floor(rand(g) * C.careers.length)];
    applyCareer(g, career);
    return g;
  }

  function applyCareer(g, career) {
    g.careerId = career.id;
    g.cash = career.cash;
    g.student = career.loan;
    g.studentPay = career.loanPay;
    g.startCash = career.cash;
    g.startNW = career.cash - career.loan;
  }

  function career(g) { return C.careers.find((c) => c.id === g.careerId); }
  function housing(g) { return C.housing.options.find((h) => h.id === g.housingId); }

  // Getters used by event content (kept as plain functions so saved games stay plain JSON).
  function ctx(g) {
    const c = career(g);
    return Object.assign(Object.create(null), g, {
      career: c,
      careerHourly: !c.salary,
      g
    });
  }

  // ---------- Pay ----------
  function grossPay(g) {
    const c = career(g);
    const base = c.salary ? c.salary / 12 : (c.hourly + g.pay.rateAdd) * c.hours * 52 / 12;
    const gross = base * g.pay.mult;
    let ot = 0;
    for (const r of activeRec(g, 'gross')) ot += gross * r.amount;
    return { gross: gross + ot, base: gross, overtime: ot };
  }

  function activeRec(g, kind) {
    return g.rec.filter((r) => r.kind === kind && r.left !== 0 && (r.from || 0) <= g.month);
  }

  // ---------- Paying money: cash, then savings, then the card, then a late payment ----------
  function pay(g, amount, label, opts) {
    opts = opts || {};
    amount = r2(amount);
    if (amount <= 0) return { cash: 0, savings: 0, card: 0, late: 0 };
    const out = { cash: 0, savings: 0, card: 0, late: 0 };
    let left = amount;
    out.cash = Math.min(g.cash, left); g.cash = r2(g.cash - out.cash); left = r2(left - out.cash);
    if (left > 0 && !opts.cashOnly) {
      out.savings = Math.min(g.savings, left); g.savings = r2(g.savings - out.savings); left = r2(left - out.savings);
      if (out.savings > 0) g.notes.push({ t: 'warn', text: `You dipped into savings: $${fmt(out.savings)} for ${label}.` });
    }
    if (left > 0 && !opts.cashOnly && !opts.noCard) {
      const room = Math.max(0, g.cardLimit - g.card);
      out.card = Math.min(room, left); g.card = r2(g.card + out.card); left = r2(left - out.card);
      if (out.card > 0) g.notes.push({ t: 'bad', text: `Charged $${fmt(out.card)} to your card at 24% APR for ${label}.` });
    }
    if (left > 0 && !opts.cashOnly) {
      out.late = left;
      g.card = r2(g.card + left + R.lateFee);
      g.cs = clamp(g.cs + R.missedCs, 300, 850);
      g.missed = true;
      g.notes.push({ t: 'bad', text: `Missed payment on ${label}: card maxed, $${R.lateFee} late fee and -60 credit score.` });
      left = 0;
    }
    return out;
  }

  // Extra payment to the highest-interest debt first.
  function payDownDebt(g, amount) {
    let left = r2(amount);
    const order = [
      { k: 'card', apr: g.cardApr },
      { k: 'other', apr: 0.2 },
      { k: 'car', apr: R.carApr },
      { k: 'student', apr: R.studentApr }
    ].sort((a, b) => b.apr - a.apr);
    let paid = 0;
    for (const d of order) {
      if (left <= 0) break;
      const p = Math.min(g[d.k], left);
      g[d.k] = r2(g[d.k] - p);
      left = r2(left - p);
      paid += p;
    }
    return { paid: r2(paid), left };
  }

  function totalDebt(g) { return r2(g.card + g.student + g.car + g.other); }
  function netWorth(g) {
    return r2(g.cash + g.savings + g.cd + g.investments + g.crypto * g.cryptoMult + g.carValue - totalDebt(g));
  }
  function stats(g) {
    return {
      cash: r2(g.cash),
      savings: r2(g.savings + g.cd),
      debt: totalDebt(g),
      cs: Math.round(g.cs),
      investments: r2(g.investments + g.crypto * g.cryptoMult),
      wb: Math.round(g.wb)
    };
  }

  // ---------- Effects (event card fx ops) ----------
  function addRec(g, item) {
    // Replace an existing recurring item with the same id (e.g. subscriptions, gym).
    const i = g.rec.findIndex((r) => r.id === item.id);
    if (i >= 0) g.rec.splice(i, 1);
    g.rec.push(item);
  }
  // Recurring items created by an event start this month if this month's bills have not been paid yet.
  function recStart(g) { return g.billsPaid ? g.month + 1 : g.month; }

  function applyFx(g, fx, card) {
    const label = card ? card.id : 'event';
    for (const op of fx || []) {
      const [k, a, b, c, d, e, f] = op;
      switch (k) {
        case 'cash': if (a >= 0) g.cash = r2(g.cash + a); else pay(g, -a, label); break;
        case 'pay': pay(g, a, label); break;
        case 'savings':
          if (a >= 0) g.savings = r2(g.savings + a);
          else { const take = Math.min(g.savings, -a); g.savings = r2(g.savings - take); if (-a - take > 0) pay(g, -a - take, label); }
          break;
        case 'toSavings': { const t = Math.min(g.cash, a); g.cash = r2(g.cash - t); g.savings = r2(g.savings + t); break; }
        case 'card': g.card = r2(g.card + a); break;
        case 'other': g.other = r2(g.other + a); break;
        case 'payDebt': {
          const res = payDownDebt(g, a);
          g.extraPaid = r2(g.extraPaid + res.paid);
          if (res.left > 0) g.investments = r2(g.investments + res.left);
          break;
        }
        case 'wb': g.wb = clamp(g.wb + a, 0, 100); break;
        case 'cs': g.cs = clamp(g.cs + a, 300, 850); break;
        case 'invest': g.investments = r2(g.investments + a); break;
        case 'buyInvest': {
          let amt = a;
          const fromCash = Math.min(g.cash, amt); g.cash = r2(g.cash - fromCash); amt -= fromCash;
          const fromSav = Math.min(g.savings, amt); g.savings = r2(g.savings - fromSav); amt -= fromSav;
          g.investments = r2(g.investments + a - amt);
          if (amt > 0) g.notes.push({ t: 'info', text: `You only had $${fmt(a - amt)} to invest.` });
          break;
        }
        case 'bill': { // ['bill', id, label, amount, months|null, tag, opts]
          const opts = f || {};
          addRec(g, Object.assign({ kind: 'bill', id: a, label: b, amount: c, left: d === null ? -1 : d, tag: e || 'need', from: opts.at || recStart(g) }, opts));
          break;
        }
        case 'income': addRec(g, { kind: 'income', id: a, label: b, amount: c, left: d, from: recStart(g) }); break;
        case 'gross': addRec(g, { kind: 'gross', id: 'gross_' + g.month, label: 'Overtime', amount: a, left: b, from: g.month + 1 }); break;
        case 'wbm': addRec(g, { kind: 'wb', id: 'wb_' + (card ? card.id : g.month), label: card ? card.id : 'wb', amount: a, left: b === null ? -1 : b, from: g.month }); break;
        case 'recAdd': {
          const r = g.rec.find((x) => x.id === a);
          if (r) r.amount = r2(Math.max(0, r.amount + b));
          break;
        }
        case 'flag': g.flags[a] = b === undefined ? true : b; break;
        case 'chance': {
          const hit = rand(g) < a;
          applyFx(g, hit ? b : c, card);
          break;
        }
        case 'later': g.sched.push({ m: g.month + a, fx: b, card: card ? card.id : null }); break;
        case 'note': g.notes.push({ t: 'info', text: a }); break;
        case 'wantsCap': g.wantsCap = { pct: a, left: b, from: g.month + 1 }; break;
        case 'special': special(g, op.slice(1)); break;
        default: throw new Error('Unknown fx op ' + k);
      }
    }
  }

  function special(g, args) {
    const [name, a, b, c] = args;
    switch (name) {
      case 'w4exempt':
        g.flags.exempt = true;
        g.notes.push({ t: 'warn', text: 'No federal tax will be withheld for 11 months. It is still owed.' });
        break;
      case 'raisePct': g.pay.mult = r2(g.pay.mult * (1 + a) * 10000) / 10000; break;
      case 'raiseHourly': g.pay.rateAdd += a; break;
      case 'carLoan': {
        g.car = r2(g.car + a); g.carPay = b; g.carValue = a; g.carDepRate = c || 0.01;
        g.rec = g.rec.filter((r) => r.id !== 'repairRisk');
        break;
      }
      case 'repairRisk':
        addRec(g, { kind: 'chance', id: 'repairRisk', label: 'Old car repair', amount: 500, p: 0.4, left: -1, from: g.month + 1 });
        break;
      case 'balanceTransfer': {
        const fee = r2(g.card * 0.03);
        g.card = r2(g.card + fee);
        g.cardApr = 0;
        g.flags.balanceTransfer = true;
        g.cs = clamp(g.cs - 10, 300, 850);
        g.notes.push({ t: 'info', text: `Transfer fee $${fmt(fee)}. No card interest for the rest of the year.` });
        break;
      }
      case 'limit': g.cardLimit = a; break;
      case 'k401': g.pay.k401 = a; g.flags.match = true; break;
      case 'crypto': {
        let amt = a;
        const fromCash = Math.min(g.cash, amt); g.cash = r2(g.cash - fromCash); amt -= fromCash;
        const fromSav = Math.min(g.savings, amt); g.savings = r2(g.savings - fromSav); amt -= fromSav;
        g.crypto = r2(a - amt);
        g.cryptoWin = rand(g) < 0.5;
        g.notes.push({ t: 'info', text: 'The coin\'s fate is revealed in month 12.' });
        break;
      }
      case 'sellAll': {
        const v = r2(g.investments);
        g.cash = r2(g.cash + v); g.investments = 0;
        g.flags.soldDip = true;
        g.notes.push({ t: 'bad', text: `Sold $${fmt(v)} of investments at the bottom. The loss is locked in.` });
        break;
      }
      case 'buyDip': {
        const want = Math.max(100, g.monthInvest || 0);
        let amt = want;
        const fromSav = Math.min(g.savings, amt); g.savings = r2(g.savings - fromSav); amt -= fromSav;
        const fromCash = Math.min(g.cash, amt); g.cash = r2(g.cash - fromCash); amt -= fromCash;
        const bought = r2(want - amt);
        g.investments = r2(g.investments + bought);
        g.notes.push({ t: 'good', text: `Bought $${fmt(bought)} more at the lower price.` });
        break;
      }
      case 'cd': { const amt = Math.min(g.savings, a); g.savings = r2(g.savings - amt); g.cd = r2(g.cd + amt); break; }
      case 'investRaise': {
        const amt = Math.round(grossPay(g).base * a / (1 + a) * 0.78);
        addRec(g, { kind: 'bill', id: 'raiseinvest', label: 'Raise, auto-invested', amount: amt, left: -1, tag: 'save', invest: true, from: recStart(g) });
        break;
      }
      default: throw new Error('Unknown special ' + name);
    }
  }

  // ---------- Month setup ----------
  function startMonth(g, m) {
    g.month = m;
    g.missed = false;
    g.newAccount = false;
    g.billsPaid = false;
    g.notes = [];
    g.monthNews = [];
    g.monthInvest = 0; g.monthSave = 0; g.monthWants = 0;
    g.monthStart = stats(g);
    const c = career(g);

    // Scheduled outcomes from earlier choices.
    const due = g.sched.filter((s) => s.m === m);
    g.sched = g.sched.filter((s) => s.m !== m);
    for (const s of due) {
      const before = g.notes.length;
      applyFx(g, s.fx, s.card ? { id: s.card } : null);
      g.monthNews.push(...g.notes.slice(before));
    }
    // Chance costs (keeping an old car).
    for (const r of activeRec(g, 'chance')) {
      if (rand(g) < r.p) {
        const before = g.notes.length;
        pay(g, r.amount, r.label);
        g.monthNews.push({ t: 'bad', text: `${r.label}: $${fmt(r.amount)}.` }, ...g.notes.slice(before));
      }
    }
    // Career quirks.
    g.monthTips = 0;
    if (c.tips && rand(g) < 0.4) g.monthTips = 40 + Math.floor(rand(g) * 81);
    if (c.raiseMonth === m) {
      g.pay.rateAdd += 1;
      g.monthNews.push({ t: 'good', text: 'Your apprenticeship raise kicked in: +$1/hr.' });
    }
    // Market dip happens at the start of month 11, so the G3 choice comes after the drop.
    if (m === R.dipMonth && g.investments > 0) {
      const loss = r2(g.investments * -R.dip);
      g.investments = r2(g.investments - loss);
      g.monthNews.push({ t: 'bad', text: `The market fell 12%. Your investments lost $${fmt(loss)}.` });
    }
    // Crypto outcome.
    if (m === 12 && g.crypto > 0) {
      g.cryptoMult = g.cryptoWin ? 1.6 : 0.2;
      g.monthNews.push(g.cryptoWin
        ? { t: 'good', text: `Your crypto coin rose 60%: $${fmt(g.crypto)} is now $${fmt(g.crypto * 1.6)}. Lucky, not smart.` }
        : { t: 'bad', text: `Your crypto coin crashed 80%: $${fmt(g.crypto)} is now $${fmt(g.crypto * 0.2)}.` });
    }
    // Burnout card.
    g.burnout = false;
    if (g.flags.burnoutNext) {
      g.flags.burnoutNext = false;
      g.burnout = true;
    }
    g.notes = [];

    // Event cards for this month.
    const q = [];
    const ch = chapterFor(m);
    if (ch.months[0] === m) q.push({ s: 'chapter' });
    q.push({ s: 'lesson' });
    if (g.burnout) q.push({ s: 'burnout' });
    const main = m === 1 ? 'E1' : m === R.dipMonth ? 'G3' : drawCard(g, ch.n, false);
    if (m === 1) q.push({ s: 'event', id: main });
    q.push({ s: 'paycheck' }, { s: 'bills' }, { s: 'budget' });
    if (m !== 1 && main) q.push({ s: 'event', id: main });
    if (main) g.used.push(main);
    if (rand(g) < R.secondCardChance) {
      const second = drawCard(g, ch.n, true);
      if (second) { g.used.push(second); q.push({ s: 'event', id: second, quick: true }); }
    }
    q.push({ s: 'wrap' });
    g.queue = q;
    g.qi = 0;
    g.view = null;
  }

  function drawCard(g, ch, quickOnly) {
    const x = ctx(g);
    const pool = C.events.filter((e) => e.ch === ch && !e.fixed && !g.used.includes(e.id) &&
      (!e.when || e.when(x)) && (!quickOnly || resolve(e.choices, x).length === 2));
    if (!pool.length) return null;
    return pool[Math.floor(rand(g) * pool.length)].id;
  }

  // ---------- Steps ----------
  function current(g) { return g.done ? { s: 'done' } : g.queue[g.qi]; }

  function needsInput(g) {
    const st = current(g);
    if (!st) return false;
    if (st.s === 'housing' || st.s === 'budget') return true;
    if (st.s === 'event') return !(g.view && g.view.result);
    return false;
  }

  // Enter the current step: automatic steps apply their effects once and keep the result in g.view.
  function enter(g) {
    const st = current(g);
    const key = g.month + ':' + g.qi + ':' + st.s;
    if (g.view && g.view.key === key) return g.view;
    let v = { key };
    switch (st.s) {
      case 'career': v.career = career(g); v.takeHome = r2(takeHomeFor(careerGross(career(g)))); v.gross = r2(careerGross(career(g))); break;
      case 'housing': v.options = housingPreview(g); break;
      case 'chapter': v.chapter = chapterFor(g.month); break;
      case 'lesson': v.lesson = C.lessons.cards.find((l) => l.m === g.month); v.news = g.monthNews; break;
      case 'burnout': {
        g.wb = clamp(g.wb + 20, 0, 100);
        v.text = 'Burnout. You were running on empty and missed a shift. You lose 25% of this paycheck, but the rest helps you recover (+20 Wellbeing).';
        break;
      }
      case 'paycheck': v = Object.assign(v, doPaycheck(g)); break;
      case 'bills': v = Object.assign(v, doBills(g)); break;
      case 'budget': v = Object.assign(v, budgetPreview(g)); break;
      case 'event': {
        const e = eventById(st.id);
        const x = ctx(g);
        v.card = { id: e.id, ch: e.ch, title: resolve(e.title, x), quick: !!st.quick,
          choices: resolve(e.choices, x).map((c) => ({ k: c.k, t: c.t, disabled: !!c.disabled })) };
        break;
      }
      case 'wrap': v = Object.assign(v, doWrap(g)); break;
    }
    g.view = v;
    return v;
  }

  function act(g, input) {
    const st = current(g);
    if (!g.view) enter(g);
    if (needsInput(g)) {
      g.actions.push({ m: g.month, s: st.s, id: st.id, i: input });
      // chooseHousing starts month 1 at its first step (the Chapter 1 card), so don't advance past it.
      if (st.s === 'housing') { chooseHousing(g, input); return null; }
      if (st.s === 'budget') { doBudget(g, input); return advance(g); }
      if (st.s === 'event') { const res = chooseEvent(g, st.id, input); g.view.result = res; return res; }
    }
    return advance(g);
  }

  function advance(g) {
    g.view = null;
    g.qi++;
    if (g.qi >= g.queue.length) {
      if (g.month >= 12) { finish(g); return null; }
      startMonth(g, g.month + 1);
    }
    return null;
  }

  // ---------- Housing ----------
  function housingPreview(g) {
    const c = career(g);
    const gross = careerGross(c);
    const th = takeHomeFor(gross);
    const fixedOther = C.housing.bills.reduce((s, b) => s + b.amount, 0) + c.loanPay;
    return C.housing.options.map((h) => ({
      id: h.id, title: h.title, sub: h.sub, blurb: h.blurb, rent: h.rent, utilities: h.utilities, wb: h.wb, wbMonth: h.wbMonth,
      rentPct: Math.round(h.rent / gross * 100),
      leftover: Math.round(th - h.rent - h.utilities - fixedOther - R.buffer)
    }));
  }

  function chooseHousing(g, id) {
    const h = C.housing.options.find((o) => o.id === id) || C.housing.options[0];
    g.housingId = h.id;
    g.wb = h.wb;
    addRec(g, { kind: 'bill', id: 'rent', label: 'Rent', amount: h.rent, left: -1, tag: 'need', from: 1 });
    addRec(g, { kind: 'bill', id: 'utilities', label: 'Utilities', amount: h.utilities, left: -1, tag: 'need', from: 1 });
    for (const b of C.housing.bills) addRec(g, { kind: 'bill', id: b.id, label: b.label, amount: b.amount, left: -1, tag: b.tag, from: 1 });
    g.hist = [];
    startMonth(g, 1);
  }

  // ---------- Paycheck ----------
  function doPaycheck(g) {
    const { gross, overtime } = grossPay(g);
    const pretax = r2(gross * g.pay.k401);
    const match = g.pay.k401 > 0 ? r2(gross * Math.min(0.04, g.pay.k401)) : 0;
    let fed = r2(annualFedTax((gross - pretax) * 12) / 12);
    let fedNote = null;
    if (g.flags.exempt && g.month <= 11) {
      g.taxOwed = r2(g.taxOwed + fed);
      fedNote = 'W-4 "exempt": nothing withheld (still owed)';
      fed = 0;
      if (g.month === 11) addRec(g, { kind: 'bill', id: 'w4bill', label: 'IRS tax bill (W-4 exempt) + $50 penalty', amount: r2(g.taxOwed + 50), left: 1, tag: 'need', from: 12 });
    }
    const ss = r2(gross * R.ss), med = r2(gross * R.medicare);
    let net = r2(gross - pretax - fed - ss - med);
    const extras = [];
    if (g.monthTips) extras.push({ label: 'Tips', amount: g.monthTips });
    for (const r of activeRec(g, 'income')) extras.push({ label: r.label, amount: r.amount });
    let fees = [];
    if (g.flags.checkCash) fees.push({ label: 'Check-cashing fee (2%)', amount: r2(net * 0.02) });
    if (g.burnout) fees.push({ label: 'Missed shift (burnout)', amount: r2(net * 0.25) });
    const extraTotal = extras.reduce((s, x) => s + x.amount, 0);
    const feeTotal = fees.reduce((s, x) => s + x.amount, 0);
    const deposit = r2(net + extraTotal - feeTotal);
    g.cash = r2(g.cash + deposit);
    g.sideIncome = r2(g.sideIncome + extras.filter((x) => x.label !== 'Tips').reduce((s, x) => s + x.amount, 0) + overtime * 0.75);
    if (pretax + match > 0) g.investments = r2(g.investments + pretax + match);
    g.monthTakeHome = deposit;
    g.monthInvest = r2(pretax + match);
    return { gross: r2(gross), overtime: r2(overtime), pretax, match, fed, fedNote, ss, med, net, extras, fees, deposit, month: g.month };
  }

  // ---------- Fixed bills ----------
  function doBills(g) {
    const lines = [];
    g.notes = [];
    let needs = 0, wants = 0, debtMin = 0, saveT = 0;
    const bills = activeRec(g, 'bill');
    for (const b of bills) {
      if (b.invest || b.save) {
        // Automatic transfers only move money you have.
        const amt = Math.min(g.cash, b.amount);
        g.cash = r2(g.cash - amt);
        if (b.invest) { g.investments = r2(g.investments + amt); g.monthInvest = r2(g.monthInvest + amt); }
        else g.savings = r2(g.savings + amt);
        saveT += amt;
        lines.push({ label: b.label, amount: amt, status: amt < b.amount ? 'short' : 'paid', kind: 'save' });
        continue;
      }
      if (b.tag === 'save') { // money that leaves (e.g. whole-life premium)
        const res = pay(g, b.amount, b.label);
        saveT += b.amount;
        lines.push({ label: b.label, amount: b.amount, status: statusOf(res) });
        continue;
      }
      let amt = b.amount;
      if (b.debtRef === 'other') {
        amt = Math.min(amt, g.other);
        if (amt <= 0) { b.left = 1; continue; } // already paid off early
      }
      if (b.bnpl && g.cash < amt) {
        g.card = r2(g.card + 25);
        g.cs = clamp(g.cs - 20, 300, 850);
        g.notes.push({ t: 'bad', text: 'Buy now, pay later installment was late: $25 fee and -20 credit score.' });
      }
      const res = pay(g, amt, b.label);
      if (b.debtRef === 'other') g.other = r2(Math.max(0, g.other - amt));
      if (b.tag === 'want') wants += amt; else if (b.tag === 'debt') debtMin += amt; else needs += amt;
      lines.push({ label: b.label, amount: amt, status: statusOf(res) });
    }
    // Student loan.
    if (g.student > 0) {
      const interest = r2(g.student * R.studentApr / 12);
      const p = Math.min(g.studentPay, r2(g.student + interest));
      const res = pay(g, p, 'student loan');
      g.student = r2(Math.max(0, g.student + interest - p));
      debtMin += p;
      lines.push({ label: 'Student loan payment', amount: p, status: statusOf(res) });
    }
    // Car loan.
    if (g.car > 0) {
      const interest = r2(g.car * R.carApr / 12);
      const p = Math.min(g.carPay, r2(g.car + interest));
      const res = pay(g, p, 'car loan');
      g.car = r2(Math.max(0, g.car + interest - p));
      debtMin += p;
      lines.push({ label: 'Car loan payment', amount: p, status: statusOf(res) });
    }
    // Credit card minimum (cannot be paid with the card itself).
    if (g.card > 0) {
      const min = r2(Math.min(g.card, Math.max(R.cardMinFloor, g.card * R.cardMinPct)));
      const before = g.card;
      const res = pay(g, min, 'credit card minimum', { noCard: true });
      // pay() books a shortfall as new card debt, but the unpaid part of a card payment is already on the card:
      // reduce the balance by what was paid, then add only the late fee.
      g.card = r2(Math.max(0, before - (min - res.late)) + (res.late ? R.lateFee : 0));
      debtMin += min - res.late;
      lines.push({ label: 'Credit card minimum', amount: min, status: statusOf(res) });
    }
    g.billsPaid = true;
    g.needBills = needs;
    g.monthBills = { needs: r2(needs), wants: r2(wants), debtMin: r2(debtMin), save: r2(saveT) };
    g.monthSave = r2(saveT);
    return { lines, notes: g.notes.slice(), total: r2(lines.reduce((s, l) => s + l.amount, 0)) };
  }
  function statusOf(res) { return res.late ? 'late' : res.card ? 'card' : res.savings ? 'savings' : 'paid'; }

  // ---------- Budget ----------
  function budgetPreview(g) {
    const leftover = r2(Math.max(0, g.cash - R.buffer));
    const cap = g.wantsCap && g.wantsCap.left !== 0 && g.wantsCap.from <= g.month ? g.wantsCap.pct : null;
    return {
      leftover, buffer: R.buffer, takeHome: g.monthTakeHome, bills: g.monthBills,
      investLocked: g.month < R.investUnlockMonth, wantsCap: cap,
      debts: { card: g.card, other: g.other, car: g.car, student: g.student },
      short: g.cash < R.buffer
    };
  }

  function normAlloc(g, a) {
    a = Object.assign({ savings: 0, wants: 0, extra: 0, invest: 0 }, a || {});
    for (const k in a) a[k] = Math.max(0, Number(a[k]) || 0);
    if (g.month < R.investUnlockMonth) { a.savings += a.invest; a.invest = 0; }
    const cap = budgetPreview(g).wantsCap;
    if (cap !== null && a.wants > cap) { a.savings += a.wants - cap; a.wants = cap; }
    const sum = a.savings + a.wants + a.extra + a.invest;
    if (sum <= 0) return { savings: 100, wants: 0, extra: 0, invest: 0 };
    const out = {};
    for (const k of ['savings', 'wants', 'extra', 'invest']) out[k] = a[k] * 100 / sum;
    return out;
  }

  function meterFor(g, wantsAmt, saveAmt) {
    const th = g.monthTakeHome || 1;
    const b = g.monthBills || { needs: 0, wants: 0, debtMin: 0, save: 0 };
    const needs = b.needs / th * 100;
    const wants = (b.wants + wantsAmt) / th * 100;
    const sd = (b.debtMin + b.save + saveAmt) / th * 100;
    const ok = (v, t) => Math.abs(v - t) <= 10;
    return { needs: Math.round(needs), wants: Math.round(wants), sd: Math.round(sd),
      green: ok(needs, 50) && ok(wants, 30) && ok(sd, 20), wantsRed: wants > 30 };
  }

  function doBudget(g, alloc) {
    const p = normAlloc(g, alloc);
    const leftover = r2(Math.max(0, g.cash - R.buffer));
    const amt = {};
    for (const k of ['savings', 'wants', 'extra', 'invest']) amt[k] = r2(leftover * p[k] / 100);
    g.cash = r2(g.cash - amt.savings - amt.wants - amt.extra - amt.invest);
    g.savings = r2(g.savings + amt.savings);
    g.investments = r2(g.investments + amt.invest);
    const res = payDownDebt(g, amt.extra);
    g.extraPaid = r2(g.extraPaid + res.paid);
    if (res.left > 0) g.savings = r2(g.savings + res.left); // nothing left to pay down: keep it
    g.monthLeft = leftover;
    g.monthWants = r2((g.monthBills ? g.monthBills.wants : 0) + amt.wants);
    g.monthInvest = r2(g.monthInvest + amt.invest);
    g.monthMeter = meterFor(g, amt.wants, amt.savings + amt.extra + amt.invest);
    g.lastAlloc = p;
    return amt;
  }

  // ---------- Events ----------
  function chooseEvent(g, id, key) {
    const e = eventById(id);
    const x = ctx(g);
    const choices = resolve(e.choices, x);
    let choice = choices.find((c) => c.k === key) || choices[0];
    const best = e.best ? e.best(x) : {};
    const spMax = Object.values(best).reduce((m, v) => Math.max(m, v), 0);
    const earned = best[choice.k] || 0;
    g.spAvail += spMax;
    g.sp += earned;
    const before = stats(g);
    const nwBefore = netWorth(g);
    const recBefore = JSON.stringify(g.rec);
    g.notes = [];
    const fx = resolve(choice.fx, x);
    applyFx(g, fx, e);
    const after = stats(g);
    const nwAfter = netWorth(g);
    // Money impact over the rest of the year: immediate net-worth change plus new recurring bills/income.
    let impact = nwAfter - nwBefore;
    if (JSON.stringify(g.rec) !== recBefore) impact += recurringImpact(g, JSON.parse(recBefore));
    if (e.id === 'D3' && choice.k === 'A') impact -= 32000 * 0.15;
    const isBest = earned > 0 && earned === spMax;
    const entry = {
      m: g.month, id: e.id, title: resolve(e.title, x), choice: choice.k, choiceText: choice.t,
      sp: earned, spMax, best: isBest, impact: Math.round(impact), why: e.why, scam: !!e.scam
    };
    g.log.push(entry);
    const diffs = {};
    for (const k in after) if (Math.abs(after[k] - before[k]) >= 0.5) diffs[k] = r2(after[k] - before[k]);
    return { diffs, notes: g.notes.slice(), why: e.why, sp: earned, spMax, best: isBest || spMax === 0 };
  }

  function recurringImpact(g, oldRec) {
    const remaining = 12 - g.month;
    let impact = 0;
    const byId = (list) => Object.fromEntries(list.map((r) => [r.id, r]));
    const o = byId(oldRec), n = byId(g.rec);
    for (const id in n) {
      const r = n[id];
      const prev = o[id] ? o[id].amount : 0;
      const delta = r.amount - prev;
      if (!delta) continue;
      const months = r.left < 0 ? remaining : Math.min(r.left, remaining);
      if (r.kind === 'bill' && !r.invest && !r.save && r.debtRef !== 'other') impact -= delta * months;
      if (r.kind === 'income') impact += delta * months;
    }
    return impact;
  }

  // ---------- Month wrap-up ----------
  function doWrap(g) {
    const lines = [];
    const s0 = stats(g);
    // Savings and CD interest.
    const si = r2(g.savings * R.savingsApr / 12);
    g.savings = r2(g.savings + si);
    if (si > 0) lines.push({ t: 'good', text: `Savings earned $${fmt(si)} interest.` });
    if (g.cd > 0) g.cd = r2(g.cd * (1 + R.cdApr / 12));
    // Card interest.
    if (g.card > 0 && g.cardApr > 0) {
      const ci = r2(g.card * g.cardApr / 12);
      g.card = r2(g.card + ci);
      lines.push({ t: 'bad', text: `Credit card interest: $${fmt(ci)} on your unpaid balance.` });
    }
    // Market.
    const ret = g.month === R.dipMonth ? 0 : g.market[g.month - 1];
    if (g.investments > 0 && ret !== 0) {
      const ch = r2(g.investments * ret);
      g.investments = r2(g.investments + ch);
      lines.push({ t: ch >= 0 ? 'good' : 'bad', text: `Market ${ret >= 0 ? 'up' : 'down'} ${(Math.abs(ret) * 100).toFixed(1)}%: investments ${ch >= 0 ? '+' : '-'}$${fmt(Math.abs(ch))}.` });
    }
    // Crypto bought in month 12 (after the month started) is settled at the end of the year.
    if (g.month === 12 && g.crypto > 0 && g.cryptoMult === 1) {
      g.cryptoMult = g.cryptoWin ? 1.6 : 0.2;
      lines.push(g.cryptoWin
        ? { t: 'good', text: `Your crypto coin rose 60%: $${fmt(g.crypto)} is now $${fmt(g.crypto * 1.6)}. Lucky, not smart.` }
        : { t: 'bad', text: `Your crypto coin crashed 80%: $${fmt(g.crypto)} is now $${fmt(g.crypto * 0.2)}.` });
    }
    // Car value.
    if (g.carValue > 0) g.carValue = r2(g.carValue * (1 - (g.carDepRate || 0.01)));
    // Credit score.
    let dcs = 0;
    if (!g.missed) { dcs += 4; g.onTime++; } else g.onTime = 0;
    const util = g.cardLimit ? g.card / g.cardLimit : 0;
    dcs += util < 0.1 ? 3 : util < 0.3 ? 1 : util < 0.5 ? -3 : util < 0.9 ? -8 : -15;
    if (g.newAccount) dcs -= 10;
    g.cs = clamp(g.cs + dcs, 300, 850);
    g.minCs = Math.min(g.minCs, g.cs);
    lines.push({ t: dcs >= 0 ? 'good' : 'bad', text: `Credit score ${dcs >= 0 ? '+' : ''}${dcs} (card use ${Math.round(util * 100)}%${g.missed ? ', missed payment' : ''}).` });
    if (g.onTime >= R.onTimeForRaise && g.cardLimit < R.cardLimitRaised) {
      g.cardLimit = R.cardLimitRaised;
      lines.push({ t: 'good', text: '6 on-time months: your card limit rose to $2,500.' });
    }
    // Wellbeing.
    const th = g.monthTakeHome || 1;
    // 'leftover': fun money as a share of what was left to budget (plus want bills), floored at 10% of take-home.
    const wbBase = R.wbBase === 'leftover'
      ? Math.max((g.monthLeft || 0) + (g.monthBills ? g.monthBills.wants : 0), th * 0.1)
      : th;
    const wp = g.monthWants / wbBase * 100;
    const bd = R.wbBands;
    let dwb = wp < bd[0] ? -8 : wp < bd[1] ? -3 : wp < bd[2] ? 3 : wp < bd[3] ? 5 : 6;
    const h = housing(g);
    dwb += h.wbMonth;
    for (const r of activeRec(g, 'wb')) dwb += r.amount;
    g.wb = clamp(g.wb + dwb, 0, 100);
    lines.push({ t: dwb >= 0 ? 'good' : 'bad', text: `Wellbeing ${dwb >= 0 ? '+' : ''}${dwb} (fun money ${Math.round(wp)}% of ${R.wbBase === 'leftover' ? 'your budget' : 'take-home'}).` });
    if (g.wb <= 0) { g.flags.burnoutNext = true; lines.push({ t: 'bad', text: 'Wellbeing hit 0. Burnout is coming next month.' }); }
    if (g.wb < 50) g.wbAlways50 = false;
    // Budget meter.
    if (g.monthMeter && g.monthMeter.green) g.greenMonths++;
    // Recurring counters.
    for (const r of g.rec) if (r.left > 0 && (r.from || 0) <= g.month) r.left--;
    g.rec = g.rec.filter((r) => r.left !== 0);
    if (g.wantsCap && g.wantsCap.from <= g.month && g.wantsCap.left > 0) g.wantsCap.left--;
    g.hist.push(Object.assign({ m: g.month, nw: netWorth(g) }, stats(g)));
    return { lines, before: s0, after: stats(g) };
  }

  // ---------- Final score (GDD section 11) ----------
  const ROOMMATE_BILLS = () => {
    const h = C.housing.options.find((o) => o.id === 'roommates');
    return h.rent + h.utilities + C.housing.bills.reduce((s, b) => s + b.amount, 0);
  };
  function parFor(c) {
    return Math.round(12 * 0.5 * (takeHomeFor(careerGross(c)) - ROOMMATE_BILLS() - c.loanPay));
  }
  function gradeFor(pct) {
    return pct >= 0.85 ? 'A' : pct >= 0.70 ? 'B' : pct >= 0.55 ? 'C' : pct >= 0.40 ? 'D' : 'F';
  }
  const HEADLINES = { A: 'Money Master', B: 'On Solid Ground', C: 'Getting There', D: 'Rough Year', F: 'Tough Lessons' };

  function score(g) {
    const c = career(g);
    const par = parFor(c);
    const nwEnd = netWorth(g);
    const growth = nwEnd - g.startNW;
    const pNW = 400 * clamp(growth / (1.5 * par), 0, 1);
    const pCS = 250 * clamp((g.cs - 550) / 250, 0, 1);
    const avgWb = g.hist.length ? g.hist.reduce((s, h) => s + h.wb, 0) / g.hist.length : g.wb;
    const pWB = 150 * avgWb / 100;
    const pSP = 200 * (g.spAvail > 0 ? g.sp / g.spAvail : 1);
    const parts = { nw: Math.round(pNW), cs: Math.round(pCS), wb: Math.round(pWB), sp: Math.round(pSP) };
    const life = Math.round(pNW + pCS + pWB + pSP);
    const grade = gradeFor(life / 1000);
    return {
      life, grade, headline: HEADLINES[grade], parts,
      partGrades: { nw: gradeFor(pNW / 400), cs: gradeFor(pCS / 250), wb: gradeFor(pWB / 150), sp: gradeFor(pSP / 200) },
      par, nwStart: g.startNW, nwEnd, growth: r2(growth), avgWb: Math.round(avgWb)
    };
  }

  const BADGES = [
    { id: 'scam', name: 'Scam Spotter', how: 'Chose the best option on every scam card you drew' },
    { id: 'efund', name: 'Emergency Fund Hero', how: 'Ended with 3+ months of bills in Savings' },
    { id: 'debt', name: 'Debt Destroyer', how: '$0 card balance and $500+ extra paid toward debt' },
    { id: 'credit', name: 'Credit Climber', how: 'Ended with a credit score of 740 or higher' },
    { id: 'match', name: 'Match Maker', how: 'Took the 401(k) match or a Roth IRA' },
    { id: 'steady', name: 'Steady Hands', how: 'Held or bought during the month-11 dip' },
    { id: 'budget', name: 'Budget Boss', how: '50/30/20 meter green for 9+ months' },
    { id: 'hustle', name: 'Side Hustler', how: 'Took a side gig or overtime and saved at least half' },
    { id: 'balance', name: 'Balanced Life', how: 'Wellbeing at 50 or higher every month' },
    { id: 'comeback', name: 'Comeback Kid', how: 'Fell below 600 credit and finished above 680' }
  ];

  function badges(g) {
    const out = [];
    const scams = g.log.filter((l) => l.scam);
    if (scams.length && scams.every((l) => l.best)) out.push('scam');
    if (g.needBills > 0 && g.savings / g.needBills >= 3) out.push('efund');
    if (g.card <= 0 && g.extraPaid >= 500) out.push('debt');
    if (g.cs >= 740) out.push('credit');
    if (g.log.some((l) => l.id === 'G1' && (l.choice === 'A' || l.choice === 'B'))) out.push('match');
    if (g.log.some((l) => l.id === 'G3' && (l.choice === 'B' || l.choice === 'C'))) out.push('steady');
    if (g.greenMonths >= 9) out.push('budget');
    if (g.flags.sideGig && g.sideIncome > 0 && (g.savings + g.investments + g.extraPaid - 0) >= g.sideIncome / 2) out.push('hustle');
    if (g.wbAlways50) out.push('balance');
    if (g.minCs < 600 && g.cs > 680) out.push('comeback');
    return out;
  }

  function bestWorst(g) {
    const rated = g.log.filter((l) => l.spMax > 0 || Math.abs(l.impact) >= 50)
      .map((l) => Object.assign({}, l, { rank: l.impact + (l.sp - l.spMax / 2) * 40 }));
    const sorted = rated.slice().sort((a, b) => b.rank - a.rank);
    const best = sorted.filter((l) => l.best || l.impact > 0).slice(0, 3);
    const worst = sorted.slice().reverse().filter((l) => !l.best && !best.includes(l)).slice(0, 3);
    return { best, worst };
  }

  function finish(g) {
    g.done = true;
    g.finishedAt = Date.now();
    const s = score(g);
    g.final = Object.assign(s, { badges: badges(g), decisions: bestWorst(g), stats: stats(g), efMonths: g.needBills ? r2(g.savings / g.needBills) : 0 });
    g.queue = [{ s: 'done' }];
    g.qi = 0;
    g.view = null;
  }

  // ---------- Replay (score check) ----------
  function replay(rec) {
    const g = newGame({ seed: rec.seed, gameId: rec.gameId, playerId: rec.playerId, nickname: rec.nickname, gameNumber: rec.gameNumber, now: rec.startedAt });
    let i = 0;
    let guard = 0;
    while (!g.done && guard++ < 5000) {
      enter(g);
      if (needsInput(g)) {
        const a = rec.actions[i++];
        if (!a) throw new Error('Replay ran out of actions');
        act(g, a.i);
      } else act(g, null);
    }
    return g;
  }

  function verify(rec) {
    try {
      const g = replay(rec);
      return { ok: g.final.life === rec.lifeScore, life: g.final.life };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }

  function fmt(n) {
    return Math.round(Math.abs(n)).toLocaleString('en-US');
  }

  // Money IQ
  function quizScore(version, answers) {
    const correct = {};
    let score = 0;
    for (const q of C.quiz.versions[version]) {
      correct[q.n] = answers[q.n] === q.a;
      if (correct[q.n]) score += 10;
    }
    return { score, correct };
  }

  function eventChoices(g, id) { return resolve(eventById(id).choices, ctx(g)); }
  function eventBest(g, id) { const e = eventById(id); return e.best ? e.best(ctx(g)) : {}; }

  return {
    R, C, newGame, eventChoices, eventBest, enter, act, current, needsInput, stats, netWorth, totalDebt, career, housing,
    chapterFor, eventById, careerGross, takeHomeFor, parFor, BADGES, replay, verify, quizScore,
    normAlloc, meterFor, fmt, rand
  };
});
