// CubLife data log and shared leaderboard. Paste this into the Google Sheet's Apps Script editor
// (Extensions > Apps Script) together with Engine.gs, then deploy as a web app. Setup is in the README.
//
// POST (from the game): { kind: 'quiz' | 'game', row: {...} }. Each kind has its own tab with a header row;
//   a row whose ID is already in the tab is skipped. Game rows are re-checked by replaying the game with
//   Engine.gs; only checked games count on the leaderboard.
// GET ?action=board&career=<id or empty>&player=<player_id>: the shared leaderboard (top 10, the player's
//   own best entry and rank, and the number of games played).
//
// Team moderation: type TRUE in a game's "hidden" column to take it off the leaderboard. The row stays
// in the sheet for the paper's data.

const TABS = {
  quiz: {
    name: 'Money IQ',
    id: 'attempt_id',
    idPattern: /^q_[a-z0-9]{6,}$/,
    cols: ['attempt_id', 'taken_at', 'player_id', 'nickname', 'kind', 'version', 'score',
      'q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'answers']
  },
  game: {
    name: 'Games',
    id: 'game_id',
    idPattern: /^g_[a-z0-9]{6,}$/,
    cols: ['game_id', 'finished_at', 'started_at', 'player_id', 'nickname', 'game_number', 'career', 'housing',
      'market_seed', 'choices', 'cash', 'savings', 'debt', 'credit_score', 'investments', 'wellbeing',
      'nw_points', 'credit_points', 'wellbeing_points', 'smart_points', 'life_score', 'grade', 'badges',
      'verified', 'check_note', 'hidden', 'replay']
  }
};
const TOP_N = 10;
const MIN_PLAY_MS = 3 * 60 * 1000;
const MAX_GAMES_PER_HOUR = 20;
const CACHE_SECONDS = 20;

// ---------- Writes ----------
// Never run in the mock-data spreadsheet: real scores and test data stay in separate files.
function isMockSheet() {
  return /mock/i.test(SpreadsheetApp.getActiveSpreadsheet().getName());
}
const MOCK_ERROR = 'This script is installed in a mock-data spreadsheet. Install it in the real CubLife data sheet.';

function doPost(e) {
  if (isMockSheet()) return reply({ ok: false, error: MOCK_ERROR });
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const body = JSON.parse(e.postData.contents);
    const tab = TABS[body.kind];
    const row = body.row;
    if (!tab || !row) return reply({ ok: false, error: 'unknown kind' });
    if (!tab.idPattern.test(String(row[tab.id])) || !/^p_[a-z0-9]{6,}$/.test(String(row.player_id))) {
      return reply({ ok: false, error: 'bad ids' });
    }
    const sheet = getTab(tab);
    const values = sheet.getDataRange().getValues();
    const head = values[0];
    const idCol = head.indexOf(tab.id);
    if (values.slice(1).some((r) => r[idCol] === row[tab.id])) return reply({ ok: true, duplicate: true });

    if (body.kind === 'game') {
      const check = checkGame(row, values);
      row.verified = check.ok;
      row.check_note = check.note;
      row.hidden = false;
      clearBoardCache();
    }
    sheet.appendRow(tab.cols.map((c) => cell(row[c], c === 'replay' ? 45000 : 500)));
    return reply({ ok: true, verified: row.verified });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Replays the game from its seed and choices with Engine.gs and applies the GDD's light anti-cheat rules.
function checkGame(row, values) {
  if (typeof CubEngine === 'undefined') return { ok: false, note: 'Engine.gs is missing' };
  if (!/^[A-Za-z0-9_]{3,16}$/.test(String(row.nickname))) return { ok: false, note: 'invalid nickname' };
  const life = Number(row.life_score);
  if (!(life >= 0 && life <= 1000)) return { ok: false, note: 'score out of range' };
  let replay;
  try { replay = JSON.parse(row.replay); } catch (e) { return { ok: false, note: 'no replay data' }; }
  if (replay.gameId !== row.game_id || replay.playerId !== row.player_id) return { ok: false, note: 'replay does not match row' };
  let g;
  try { g = CubEngine.replay(replay); } catch (e) { return { ok: false, note: 'replay failed: ' + e }; }
  if (!g.final || g.final.life !== life) return { ok: false, note: 'score mismatch (is Engine.gs up to date?)' };
  if (g.careerId !== row.career) return { ok: false, note: 'career mismatch' };
  const finished = Date.parse(row.finished_at), started = Date.parse(row.started_at);
  if (!(finished - started >= MIN_PLAY_MS)) return { ok: false, note: 'finished in under 3 minutes' };
  const head = values[0];
  const pCol = head.indexOf('player_id'), fCol = head.indexOf('finished_at');
  const recent = values.slice(1).filter((r) => r[pCol] === row.player_id && Math.abs(finished - Date.parse(text(r[fCol]))) < 3600e3).length;
  if (recent >= MAX_GAMES_PER_HOUR) return { ok: false, note: 'over 20 games in an hour' };
  return { ok: true, note: '' };
}

// ---------- Reads ----------
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (isMockSheet()) return reply({ ok: false, error: MOCK_ERROR });
  if (p.action === 'board') return reply(board(String(p.career || ''), String(p.player || '')));
  // Opening the web app URL in a browser shows this, which confirms the deployment works.
  return reply({ ok: true, app: 'CubLife data log', engine: typeof CubEngine !== 'undefined' });
}

function board(career, player) {
  const ranked = rankedBoard(career);
  const meIdx = player ? ranked.list.findIndex((x) => x.pid === player) : -1;
  const show = (x) => ({
    rank: x.rank, nickname: x.nickname, life_score: x.life_score, grade: x.grade, career: x.career,
    badges: x.badges, finished_at: x.finished_at, count: x.count, isMe: !!player && x.pid === player
  });
  return {
    ok: true,
    total: ranked.total,
    players: ranked.list.length,
    list: ranked.list.slice(0, TOP_N).map(show),
    me: meIdx >= 0 ? show(ranked.list[meIdx]) : null
  };
}

// Each player's best checked game, ranked by Life Score; ties go to the earlier game.
function rankedBoard(career) {
  const cache = CacheService.getScriptCache();
  const key = 'board:' + (career || 'all');
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const values = getTab(TABS.game).getDataRange().getValues();
  const head = values[0];
  const ix = {};
  head.forEach((h, i) => { ix[h] = i; });
  const best = {};
  let total = 0;
  for (const r of values.slice(1)) {
    if (!truthy(r[ix.verified]) || truthy(r[ix.hidden])) continue;
    total++;
    if (career && r[ix.career] !== career) continue;
    const entry = {
      pid: r[ix.player_id], nickname: text(r[ix.nickname]), life_score: Number(r[ix.life_score]), grade: text(r[ix.grade]),
      career: text(r[ix.career]), badges: text(r[ix.badges]) ? text(r[ix.badges]).split('; ') : [], finished_at: text(r[ix.finished_at])
    };
    const k = entry.pid + '|' + entry.nickname;
    const cur = best[k];
    if (!cur) best[k] = { e: entry, count: 1 };
    else {
      cur.count++;
      if (entry.life_score > cur.e.life_score || (entry.life_score === cur.e.life_score && entry.finished_at < cur.e.finished_at)) cur.e = entry;
    }
  }
  const list = Object.keys(best).map((k) => best[k])
    .sort((a, b) => b.e.life_score - a.e.life_score || (a.e.finished_at < b.e.finished_at ? -1 : 1))
    .map((x, i) => Object.assign({ rank: i + 1, count: x.count }, x.e));
  const out = { total, list };
  try { cache.put(key, JSON.stringify(out), CACHE_SECONDS); } catch (e) { /* too big to cache: fine */ }
  return out;
}

function clearBoardCache() {
  const keys = ['board:all'];
  if (typeof CubEngine !== 'undefined') CubEngine.C.careers.forEach((c) => keys.push('board:' + c.id));
  CacheService.getScriptCache().removeAll(keys);
}

// ---------- Helpers ----------
function getTab(tab) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(tab.name);
  if (!sheet) {
    sheet = ss.insertSheet(tab.name);
    sheet.appendRow(tab.cols);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, tab.cols.length).setFontWeight('bold');
  }
  return sheet;
}

// Numbers and true/false stay as they are; text is stored as text (a leading apostrophe stops Sheets from
// turning it into a date or running it as a formula).
function cell(v, max) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (Array.isArray(v)) v = v.join('; ');
  return "'" + String(v).slice(0, max);
}
function text(v) { return v instanceof Date ? v.toISOString() : String(v === undefined || v === null ? '' : v); }
function truthy(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
