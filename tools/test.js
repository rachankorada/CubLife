// CubLife automated checks: run `node tools/test.js` from the project folder. Prints PASS/FAIL per check and
// exits with an error code if anything fails. Takes about a minute.
//
//   1. Content: 8 careers, 45 cards (9 per chapter), 12 lessons, 3 quiz versions that line up question by question.
//   2. Engine: 3,000 random games finish with valid numbers, every card and choice gets used, replays match.
//   3. Score check: faked scores fail the replay.
//   4. Nickname filter: blocks rude names, allows normal ones.
//   5. Google Sheet script (Code.gs + Engine.gs) in a stand-in Apps Script: posting, replay check, duplicates,
//      rejects, leaderboard top 10, career filter, hidden rows, the mock-sheet guard.
//   6. Balance: the GDD section 16 bot targets (300 games per career per bot).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const GAME = path.join(ROOT, 'game');
const E = require(path.join(GAME, 'engine.js'));
const C = E.C;

let failures = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures++;
}

// Plays one game. pick(g, step) returns the input for housing, budget and event steps.
function playGame(seed, pick, extra) {
  const g = E.newGame(Object.assign({ seed, gameId: 'g_test' + seed.toString(36).padStart(4, '0') }, extra || {}));
  for (let n = 0; !g.done && n < 500; n++) {
    const st = E.current(g);
    E.enter(g);
    E.act(g, E.needsInput(g) ? pick(g, st) : null);
  }
  return g;
}
let seedState = 12345;
const rnd = () => { seedState = (seedState * 1103515245 + 12345) % 2147483648; return seedState / 2147483648; };
const randomPick = (g, st) => {
  if (st.s === 'housing') return ['roommates', 'studio', 'onebed'][Math.floor(rnd() * 3)];
  if (st.s === 'budget') return { savings: rnd(), wants: rnd(), extra: rnd(), invest: rnd() };
  const c = E.eventChoices(g, st.id);
  return c[Math.floor(rnd() * c.length)].k;
};
const bestPick = (g, st) => {
  if (st.s === 'housing') return 'roommates';
  if (st.s === 'budget') return { savings: 50, wants: 30, extra: 20 };
  const c = E.eventChoices(g, st.id);
  const b = E.eventBest(g, st.id);
  return c.slice().sort((x, y) => (b[y.k] || 0) - (b[x.k] || 0))[0].k;
};

// ---------- 1. Content ----------
{
  check('8 careers', C.careers.length === 8);
  check('45 event cards, 9 per chapter', C.events.length === 45 && [1, 2, 3, 4, 5].every((ch) => C.events.filter((e) => e.ch === ch).length === 9));
  check('Card IDs are unique', new Set(C.events.map((e) => e.id)).size === C.events.length);
  check('12 lesson cards, one per month', C.lessons.cards.length === 12 && C.lessons.cards.every((l, i) => l.m === i + 1 && l.more.length === 2));
  check('5 chapters cover months 1 to 12', C.lessons.chapters.flatMap((c) => c.months).join() === '1,2,3,4,5,6,7,8,9,10,11,12');
  const v = C.quiz.versions;
  const versionsOk = ['A', 'B', 'C'].every((k) => v[k] && v[k].length === 10 && v[k].every((q, i) => q.n === i + 1 && q.c.length === 4 && q.a >= 0 && q.a < 4 && q.why));
  check('3 quiz versions of 10 questions with valid answers', versionsOk);
  check('Quiz question n tests the same topic in every version', versionsOk && v.A.every((q, i) => q.topic === v.B[i].topic && q.topic === v.C[i].topic));
}

// ---------- 2. Engine ----------
{
  const cards = new Set(), choices = new Set(), problems = [];
  const money = ['cash', 'savings', 'card', 'student', 'car', 'other', 'investments', 'cd'];
  for (let i = 0; i < 3000; i++) {
    try {
      const g = playGame(1 + i * 7, (g, st) => {
        const k = randomPick(g, st);
        if (st.s === 'event') { cards.add(st.id); choices.add(st.id + k); }
        return k;
      });
      if (!g.done) throw new Error('did not finish');
      for (const k of money) if (!Number.isFinite(g[k]) || g[k] < -0.01) throw new Error(`${k} = ${g[k]}`);
      if (g.cs < 300 || g.cs > 850 || g.wb < 0 || g.wb > 100) throw new Error('credit score or Wellbeing out of range');
      const f = g.final;
      if (!(f.life >= 0 && f.life <= 1000) || !'ABCDF'.includes(f.grade)) throw new Error('bad final score');
      if (i % 25 === 0 && !E.verify({ seed: g.seed, gameId: g.gameId, actions: g.actions, lifeScore: f.life }).ok) throw new Error('replay mismatch');
    } catch (e) {
      problems.push(`game ${i}: ${e.message}`);
    }
  }
  check('3,000 random games finish with valid numbers and matching replays', problems.length === 0, problems.slice(0, 3).join('; '));
  check('Every one of the 45 cards came up', cards.size === 45, `${cards.size} of 45`);
  check('Over 100 different choices were used', choices.size > 100, `${choices.size}`);
  const g = playGame(77, bestPick);
  check('First step of month 1 is the Chapter 1 card', (() => { const t = E.newGame({ seed: 5 }); E.enter(t); E.act(t, null); E.enter(t); E.act(t, 'roommates'); return E.current(t).s === 'chapter'; })());
  check('A smart-choice game scores a B or better', g.final.life >= 700, `${g.final.life}`);
}

// ---------- 3. Score check ----------
{
  const g = playGame(4242, bestPick);
  const rec = { seed: g.seed, gameId: g.gameId, actions: g.actions, lifeScore: g.final.life };
  check('An honest game passes the replay check', E.verify(rec).ok);
  check('A faked score fails the replay check', !E.verify(Object.assign({}, rec, { lifeScore: 999 })).ok);
  check('A replay with missing actions fails', !E.verify(Object.assign({}, rec, { actions: rec.actions.slice(0, 5) })).ok);
}

// ---------- 4. Nickname filter ----------
{
  const store = {};
  const ctx = { console, setTimeout: () => 0, setInterval: () => 0, atob: (s) => Buffer.from(s, 'base64').toString(), localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } }, CubEngine: E };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(GAME, 'store.js'), 'utf8'), ctx);
  const S = ctx.CubStore;
  const allowed = ['money_maven_22', 'alex', 'grapes', 'peacock', 'analyst', 'classic', 'cumulus', 'hello_kitty', 'assessment', 'Jada07'];
  const blocked = ['Sh1t_lord', 'f_u_c_k', 'b1tch', 'sexy99', 'raper', 'dick', 'ab', 'way_too_long_nickname', 'bad name', 'hi!'];
  const wrongA = allowed.filter((n) => !S.checkNickname(n).ok), wrongB = blocked.filter((n) => S.checkNickname(n).ok);
  check('Nickname filter allows normal names', wrongA.length === 0, wrongA.join(', '));
  check('Nickname filter blocks rude or invalid names', wrongB.length === 0, wrongB.join(', '));
}

// ---------- 5. Google Sheet script ----------
{
  execFileSync(process.execPath, [path.join(__dirname, 'google-sheet', 'build-engine.js')]);
  const load = (sheetName) => {
    const sheets = {}, cache = new Map();
    const makeSheet = () => {
      const rows = [];
      return {
        rows,
        appendRow: (r) => rows.push(r.map((v) => (typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v))),
        getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()) }),
        getRange: () => ({ setFontWeight() {} }),
        setFrozenRows() {}
      };
    };
    const ctx = {
      console,
      LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      SpreadsheetApp: { getActiveSpreadsheet: () => ({ getName: () => sheetName, getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet()) }) },
      CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) || null, put: (k, v) => cache.set(k, v), removeAll: (ks) => ks.forEach((k) => cache.delete(k)) }) },
      ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: 'json' } }
    };
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    for (const f of ['Engine.gs', 'Code.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname, 'google-sheet', f), 'utf8'), ctx, { filename: f });
    return { ctx, sheets, cache };
  };
  const row = (g, opts) => {
    const f = g.final;
    const start = Date.UTC(2026, 10, 10, 22);
    return Object.assign({
      game_id: g.gameId, started_at: new Date(start).toISOString(), finished_at: new Date(start + 11 * 60e3).toISOString(),
      player_id: g.playerId, nickname: g.nickname, game_number: 1, career: g.careerId, housing: g.housingId, market_seed: g.seed,
      life_score: f.life, grade: f.grade, badges: f.badges.join('; '),
      replay: JSON.stringify({ seed: g.seed, gameId: g.gameId, playerId: g.playerId, nickname: g.nickname, actions: g.actions, lifeScore: f.life })
    }, opts || {});
  };
  const game = (seed, pid, nick) => playGame(seed, bestPick, { playerId: pid, nickname: nick });
  const { ctx, sheets } = load('CubLife data');
  const post = (r, kind) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ kind: kind || 'game', row: r }) } }));
  const board = (params) => JSON.parse(ctx.doGet({ parameter: Object.assign({ action: 'board' }, params) }));
  check('Sheet script loads with the game rules', JSON.parse(ctx.doGet({})).engine === true);
  const g1 = game(101, 'p_aaaaaa', 'alex'), g2 = game(202, 'p_bbbbbb', 'maya');
  check('An honest game is stored and verified', post(row(g1)).verified === true && post(row(g2)).verified === true);
  check('A duplicate post is skipped', post(row(g1)).duplicate === true && sheets.Games.rows.length === 3);
  check('A faked score is stored but not verified', post(row(game(303, 'p_cccccc', 'cheat'), { life_score: 999 })).verified === false);
  check('A game finished in under 3 minutes is not verified', post(row(game(404, 'p_dddddd', 'speedy'), { finished_at: new Date(Date.UTC(2026, 10, 10, 22, 1)).toISOString() })).verified === false);
  check('A bad nickname is not verified', post(row(game(505, 'p_eeeeee', 'x'), { nickname: '<b>bad</b>' })).verified === false);
  check('Rows with bad IDs are rejected', post(row(game(606, 'p_ffffff', 'y'), { game_id: 'nope' })).ok === false);
  check('A quiz row is stored', post({ attempt_id: 'q_abcdef', player_id: 'p_aaaaaa', kind: 'before', version: 'A', score: 60 }, 'quiz').ok === true && sheets['Money IQ'].rows.length === 2);
  const b = board({ player: 'p_aaaaaa' });
  check('Leaderboard shows only verified games, best first', b.total === 2 && b.list.length === 2 && b.list[0].life_score >= b.list[1].life_score);
  check('Leaderboard marks the asking player', b.me && b.me.isMe === true);
  check('Career filter narrows the board', board({ career: g2.careerId }).list.every((r) => r.career === g2.careerId));
  for (let i = 0; i < 12; i++) post(row(game(1000 + i * 37, 'p_seed' + 'abcdefghijkl'[i] + 'x', 'player' + i)));
  check('Leaderboard returns the top 10 only', board({}).list.length === 10);
  sheets.Games.rows[1][sheets.Games.rows[0].indexOf('hidden')] = 'TRUE';
  ctx.CacheService.getScriptCache().removeAll(['board:all']);
  check('A hidden game leaves the board', board({}).total === 13);
  const mock = load('CubLife Money IQ data (mock)');
  check('The script refuses to run in a mock-data sheet', JSON.parse(mock.ctx.doGet({ parameter: { action: 'board' } })).ok === false);
}

// ---------- 6. Balance ----------
{
  const out = execFileSync(process.execPath, [path.join(__dirname, 'sim.js'), '300'], { encoding: 'utf8' });
  const lines = out.split('\n').filter((l) => /^\s+(PASS|FAIL)\s/.test(l));
  for (const l of lines) check('Balance: ' + l.trim().replace(/^(PASS|FAIL)\s+/, ''), l.includes('PASS'));
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
