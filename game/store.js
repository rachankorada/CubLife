// CubLife storage (GDD sections 12, 13, 15).
// Saves the in-progress game after every step, keeps the player profile, records finished games and
// Money IQ attempts, and builds the leaderboard. Stage 1 keeps everything in this browser; Stage 2 swaps
// `remote` for the Supabase submit_score function (see README).
(function (root) {
  'use strict';
  const E = root.CubEngine;
  const K = { player: 'cublife.player', game: 'cublife.game', games: 'cublife.games', quiz: 'cublife.quiz', settings: 'cublife.settings', outbox: 'cublife.outbox' };
  const CONFIG = root.CubConfig || {};
  // Test mode (game/index.html?test): games and quiz answers stay on this device and are never sent to the sheet.
  const TEST = !!(root.location && /[?&]test(=|&|$)/.test(root.location.search));

  function read(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function remove(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }

  function randomId(prefix) {
    const a = new Uint8Array(6);
    (root.crypto || {}).getRandomValues ? root.crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
    return prefix + Array.from(a, (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  }

  // ---------- Player ----------
  function player() {
    let p = read(K.player, null);
    if (!p) { p = { id: randomId('p_'), nickname: '', quizBefore: null, quizAfter: null, games: 0 }; write(K.player, p); }
    return p;
  }
  function savePlayer(p) { write(K.player, p); }

  // ---------- Settings ----------
  function settings() { return Object.assign({ sound: false }, read(K.settings, {})); }
  function saveSettings(s) { write(K.settings, s); }

  // ---------- In-progress game ----------
  function loadGame() {
    const g = read(K.game, null);
    return g && g.v === 1 && !g.done ? g : null;
  }
  function saveGame(g) { write(K.game, g); }
  function clearGame() { remove(K.game); }

  // ---------- Nickname rules and filter ----------
  // Blocklist is checked with spaces, numbers-as-letters and repeated letters removed. Extend before launch
  // (launch checklist: test with 50 blocked and 50 allowed names).
  const BLOCK_PLAIN = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore',
    'porn', 'penis', 'vagina', 'nazi', 'hitler', 'rape', 'rapist', 'molest', 'killyou', 'kys', 'sex', 'boob', 'tits', 'damn', 'crap', 'piss', 'wank', 'twat', 'jizz', 'cum', 'anal', 'dildo'];
  // Slurs stored encoded so the source stays readable.
  const BLOCK_ENC = ['bmlnZ2Vy', 'bmlnZ2E=', 'ZmFnZ290', 'ZmFn', 'cmV0YXJk', 'c3BpYw==', 'Y2hpbms=', 'a2lrZQ==', 'd2V0YmFjaw==', 'dHJhbm55', 'ZHlrZQ==', 'Z29vaw==', 'Y29vbg=='];
  const EDGE = new Set(['rape', 'anal', 'cock', 'dick', 'cum', 'sex', 'kys', 'tits', 'piss', 'crap', 'damn', 'boob', 'porn', 'nazi', 'twat', 'wank', 'jizz',
    atobSafe('ZmFn'), atobSafe('c3BpYw=='), atobSafe('a2lrZQ=='), atobSafe('Y29vbg=='), atobSafe('Z29vaw=='), atobSafe('ZHlrZQ==')]);
  function atobSafe(s) { try { return atob(s); } catch (e) { return ''; } }
  let blockList = null;
  function blocklist() {
    if (!blockList) {
      const dec = (s) => { try { return atob(s); } catch (e) { return ''; } };
      blockList = BLOCK_PLAIN.concat(BLOCK_ENC.map(dec)).filter(Boolean);
    }
    return blockList;
  }
  function normalize(s) {
    const map = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i' };
    return s.toLowerCase().split('').map((c) => map[c] || c).join('').replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
  }
  function checkNickname(name) {
    if (name.length < 3) return { ok: false, msg: 'At least 3 characters.' };
    if (name.length > 16) return { ok: false, msg: '16 characters at most.' };
    if (!/^[A-Za-z0-9_]+$/.test(name)) return { ok: false, msg: 'Letters, numbers and underscores only.' };
    const n = normalize(name);
    const raw = name.toLowerCase().replace(/[^a-z]/g, '');
    for (const w of blocklist()) {
      const wn = w.replace(/(.)\1+/g, '$1');
      // Short words that hide inside innocent ones (grapes, peacock, analyst) only match a whole-ish name.
      const near = (x, y) => x === y || (x.startsWith(y) && x.length <= y.length + 2);
      const hit = EDGE.has(w) ? (near(n, wn) || near(raw, w)) : (n.includes(wn) || raw.includes(w));
      if (hit) return { ok: false, msg: 'Try another nickname.' };
    }
    return { ok: true, msg: 'Looks good.' };
  }

  // ---------- Finished games ----------
  function games() { return read(K.games, []); }

  function recordGame(g) {
    const f = g.final;
    const rec = {
      game_id: g.gameId,
      player_id: g.playerId,
      nickname: g.nickname,
      started_at: new Date(g.startedAt).toISOString(),
      finished_at: new Date(g.finishedAt || Date.now()).toISOString(),
      game_number: g.gameNumber,
      career: g.careerId,
      housing: g.housingId,
      market_seed: g.seed,
      choices: g.log.map((l) => `${l.id}:${l.choice}`).join(', '),
      final_stats: f.stats,
      score_parts: [f.parts.nw, f.parts.cs, f.parts.wb, f.parts.sp],
      life_score: f.life,
      grade: f.grade,
      badges: f.badges,
      hidden: false,
      test: !!g.test,
      // Full action log so the score can be re-checked by replaying the game.
      replay: { seed: g.seed, gameId: g.gameId, playerId: g.playerId, nickname: g.nickname, gameNumber: g.gameNumber, startedAt: g.startedAt, actions: g.actions, lifeScore: f.life }
    };
    // Light anti-cheat (GDD section 12): recompute, sanity limits, rate limit.
    const check = E.verify(rec.replay);
    const playMs = (g.finishedAt || Date.now()) - g.startedAt;
    const recent = games().filter((x) => x.player_id === g.playerId && Date.now() - Date.parse(x.finished_at) < 3600e3).length;
    rec.verified = check.ok && f.life <= 1000 && playMs >= 3 * 60e3 && recent < 20;
    rec.reject_reason = !check.ok ? 'score mismatch' : f.life > 1000 ? 'over 1000' : playMs < 3 * 60e3 ? 'under 3 minutes' : recent >= 20 ? 'rate limit' : null;
    const all = games();
    if (!all.some((x) => x.game_id === rec.game_id)) {
      all.push(rec);
      write(K.games, all);
      // Only games that pass the local check go to the shared leaderboard; the sheet checks them again.
      if (rec.verified && !rec.test) queueForSheet('game', sheetGameRow(rec));
    }
    return rec;
  }

  // One row of the sheet's Games tab (tools/google-sheet/Code.gs). The replay lets the sheet re-check the score.
  function sheetGameRow(r) {
    return {
      game_id: r.game_id, finished_at: r.finished_at, started_at: r.started_at, player_id: r.player_id, nickname: r.nickname,
      game_number: r.game_number, career: r.career, housing: r.housing, market_seed: r.market_seed, choices: r.choices,
      cash: r.final_stats.cash, savings: r.final_stats.savings, debt: r.final_stats.debt, credit_score: r.final_stats.cs,
      investments: r.final_stats.investments, wellbeing: r.final_stats.wb,
      nw_points: r.score_parts[0], credit_points: r.score_parts[1], wellbeing_points: r.score_parts[2], smart_points: r.score_parts[3],
      life_score: r.life_score, grade: r.grade, badges: r.badges.join('; '), replay: JSON.stringify(r.replay)
    };
  }

  // This player's own games on this device, for the personal leaderboard.
  function myGames() {
    const p = player();
    return games().filter((r) => r.player_id === p.id && r.verified !== false && !r.test);
  }

  // ---------- Money IQ attempts ----------
  const QUIZ_COLS = ['attempt_id', 'taken_at', 'player_id', 'nickname', 'kind', 'version', 'score',
    'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'answers'];
  function quizAttempts() { return read(K.quiz, []); }
  function recordQuiz(p, kind, version, answers, res) {
    const row = {
      attempt_id: randomId('q_'),
      taken_at: new Date().toISOString(),
      player_id: p.id,
      nickname: p.nickname || '',
      kind,
      version,
      score: res.score,
      // q1..q10: 1 = correct, 0 = wrong. Question n tests the same skill in every version.
      answers: Object.keys(answers).sort((a, b) => a - b).map((k) => `${k}:${'ABCD'[answers[k]]}`).join(', ')
    };
    for (let n = 1; n <= 10; n++) row['q' + n] = res.correct[n] ? 1 : 0;
    if (TEST) row.test = true;
    const all = quizAttempts();
    all.push(row);
    write(K.quiz, all);
    if (!TEST) queueForSheet('quiz', row);
    return row;
  }

  // ---------- Google Sheet log ----------
  // Rows wait in an outbox in this browser until they are sent, so nothing is lost when school Wi-Fi drops.
  // The sheet's Apps Script (tools/google-sheet/Code.gs) adds each row; the row ID stops duplicates.
  function outbox() { return read(K.outbox, []); }
  const rowId = (item) => item.row.attempt_id || item.row.game_id;
  function queueForSheet(kind, row) {
    if (!CONFIG.sheetUrl) return;
    const box = outbox();
    box.push({ kind, row });
    write(K.outbox, box);
    flushOutbox();
  }
  // Returns a promise that settles when the outbox has been sent (or sending failed); callers can wait on it.
  let flushing = null;
  function flushOutbox() {
    if (!CONFIG.sheetUrl || !root.fetch) return Promise.resolve();
    if (root.navigator && root.navigator.onLine === false) return Promise.resolve();
    if (!flushing) flushing = sendOutbox().finally(() => { flushing = null; });
    return flushing;
  }
  async function sendOutbox() {
    try {
      let box = outbox();
      while (box.length) {
        const item = box[0];
        // text/plain avoids a CORS preflight, which Apps Script web apps don't answer.
        await fetch(CONFIG.sheetUrl, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ kind: item.kind, row: item.row }) });
        box = outbox().filter((x) => rowId(x) !== rowId(item));
        write(K.outbox, box);
      }
    } catch (e) {
      // Offline or blocked: keep the rows and try again later.
    }
  }
  const pendingGames = () => outbox().filter((x) => x.kind === 'game').length;

  // ---------- Shared leaderboard (from the Google Sheet) ----------
  function sharedBoardAvailable() { return !!CONFIG.sheetUrl; }
  async function fetchSharedBoard(career) {
    const url = CONFIG.sheetUrl + '?action=board&career=' + encodeURIComponent(career || '') + '&player=' + encodeURIComponent(player().id);
    const ctrl = root.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 12000);
    try {
      const res = await fetch(url, { signal: ctrl ? ctrl.signal : undefined });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'board error');
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
  if (root.addEventListener) root.addEventListener('online', flushOutbox);
  setTimeout(flushOutbox, 1500);
  if (CONFIG.sheetUrl) setInterval(() => { if (outbox().length) flushOutbox(); }, 60000);

  // ---------- Leaderboard ----------
  // Every verified game posts; the board shows each player's best score, with the number of games.
  function leaderboard(careerFilter) {
    const rows = games().filter((r) => r.verified !== false && !r.hidden && !r.test);
    const total = games().filter((r) => !r.test).length;
    const byPlayer = new Map();
    for (const r of rows) {
      if (careerFilter && r.career !== careerFilter) continue;
      const key = r.player_id + '|' + r.nickname;
      const cur = byPlayer.get(key);
      if (!cur) byPlayer.set(key, { best: r, count: 1 });
      else {
        cur.count++;
        if (r.life_score > cur.best.life_score || (r.life_score === cur.best.life_score && r.finished_at < cur.best.finished_at)) cur.best = r;
      }
    }
    const list = Array.from(byPlayer.values())
      .sort((a, b) => b.best.life_score - a.best.life_score || a.best.finished_at.localeCompare(b.best.finished_at))
      .map((x, i) => Object.assign({ rank: i + 1, count: x.count }, x.best));
    return { list, total };
  }

  // ---------- CSV export (GDD section 13) ----------
  function csv(rows, cols) {
    const esc = (v) => {
      const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [cols.join(',')].concat(rows.map((r) => cols.map((c) => esc(r[c])).join(','))).join('\n');
  }
  function exportGamesCsv() {
    const rows = games().map((r) => Object.assign({}, r, {
      cash: r.final_stats.cash, savings: r.final_stats.savings, debt: r.final_stats.debt,
      credit_score: r.final_stats.cs, investments: r.final_stats.investments, wellbeing: r.final_stats.wb,
      nw_points: r.score_parts[0], credit_points: r.score_parts[1], wellbeing_points: r.score_parts[2], smart_points: r.score_parts[3],
      badges: r.badges.join('; ')
    }));
    return csv(rows, ['game_id', 'player_id', 'nickname', 'started_at', 'finished_at', 'game_number', 'career', 'housing', 'market_seed', 'choices',
      'cash', 'savings', 'debt', 'credit_score', 'investments', 'wellbeing', 'nw_points', 'credit_points', 'wellbeing_points', 'smart_points',
      'life_score', 'grade', 'badges', 'verified', 'hidden', 'test']);
  }
  function exportQuizCsv() {
    // Older rows (before quiz versions) have no version or per-question columns.
    return csv(quizAttempts().map((r) => Object.assign({ version: 'A' }, r)), QUIZ_COLS.concat('test'));
  }

  root.CubStore = {
    player, savePlayer, settings, saveSettings, loadGame, saveGame, clearGame,
    checkNickname, recordGame, games, recordQuiz, quizAttempts, leaderboard, exportGamesCsv, exportQuizCsv, randomId,
    isTest: () => TEST,
    flushOutbox, outbox, pendingGames, myGames, sharedBoardAvailable, fetchSharedBoard
  };
})(this);
