// Valtrivia's website: Cloudflare serves the game from /public, and this file answers /api/*.
// It keeps scores and feedback in a D1 database (binding: DB). Tables are created on first use.
// Nothing here sends out other players' names, scores or notes: read them in the Cloudflare dashboard (see README).
//
// What is stored: a one-way hash of a random ID the browser made up, a random label like "Lucky Falcon 42", scores, and feedback notes.
// Visits and games started are kept only as totals per day, with no ID.
// No accounts, emails or IP addresses.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS players (pid TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS scores (mode TEXT NOT NULL, day TEXT NOT NULL, pid TEXT NOT NULL, score INTEGER NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (mode, day, pid))`,
  `CREATE INDEX IF NOT EXISTS scores_rank ON scores (mode, day, score DESC, at)`,
  // how many players finished a day's seven on each score: keeps the percentile cheap however many people play
  `CREATE TABLE IF NOT EXISTS daily_hist (day TEXT NOT NULL, score INTEGER NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (day, score))`,
  `CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, at INTEGER NOT NULL, mode TEXT NOT NULL, day TEXT NOT NULL, note TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS feedback_at ON feedback (at)`,
  `CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, what TEXT NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (day, what))`,
];
let ready = null;
const setup = (db) => (ready ??= db.batch(SCHEMA.map((s) => db.prepare(s))).catch((e) => { ready = null; throw e; }));

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
class Bad extends Error { constructor(message, status = 400) { super(message); this.status = status; } }

async function playerId(token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{32}$/.test(token)) throw new Bad('bad player');
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vt:' + token));
  return [...new Uint8Array(h)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// the random label the browser picked, only there to tell runs apart when reading the scores
const label = (raw) => (typeof raw === 'string' && /^[\p{L}\p{N} _-]{3,18}$/u.test(raw) ? raw : 'Player');

const int = (v, max) => { if (!Number.isInteger(v) || v < 0 || v > max) throw new Bad('bad number'); return v; };
// the player's own date, which can be a day either side of UTC
function checkDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) throw new Bad('bad day');
  if (!(Math.abs(Date.parse(day + 'T12:00:00Z') - Date.now()) <= 36 * 36e5 + 6e4)) throw new Bad('bad day');
  return day;
}
// the most an answer can score: a Radiant is 1,100, and in Infinity a full combo doubles it and speed adds 100
const MAX = { daily: 1100, dm: 1100, inf: 2300 }, STEP = { daily: 50, dm: 50, inf: 10 };
function checkScore(mode, score, n) { int(score, 2e7); if (score % STEP[mode] || score > n * MAX[mode]) throw new Bad('bad score'); return score; }

// a gentle speed limit per visitor, held in memory only
const hits = new Map();
function throttle(ip) {
  const now = Date.now(), h = hits.get(ip);
  if (hits.size > 5000) hits.clear();
  if (!h || now - h.t > 6e4) return void hits.set(ip, { t: now, c: 1 });
  if (++h.c > 40) throw new Bad('Too many requests. Try again in a minute.', 429);
}

// what the game counts: each browser adds to a total at most once a day
const COUNTS = new Set(['visit_new', 'visit_back', 'daily_start', 'daily_done', 'past_start', 'past_done', 'inf_start', 'inf_done', 'grid_start', 'grid_done', 'practice_start', 'practice_done', 'share']);

const savePlayer = (db, pid, name) =>
  db.prepare(`INSERT INTO players (pid, name, at) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET name = excluded.name`).bind(pid, name, Date.now());

const ROUTES = {
  // Infinity and Deathmatch: keep the best score
  async score(db, b) {
    const pid = await playerId(b.t), mode = b.mode;
    if (mode !== 'inf' && mode !== 'dm') throw new Bad('bad mode');
    const day = mode === 'dm' ? checkDay(b.day) : '', n = int(b.n, 5000), score = checkScore(mode, b.score, n);
    if (score > 0) {
      await db.batch([
        savePlayer(db, pid, label(b.name)),
        db.prepare(`INSERT INTO scores (mode, day, pid, score, n, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
          ON CONFLICT (mode, day, pid) DO UPDATE SET score = excluded.score, n = excluded.n, at = excluded.at WHERE excluded.score > scores.score`).bind(mode, day, pid, score, n, Date.now()),
      ]);
    }
    return { ok: true };
  },
  // the daily: only the first finish counts, then say how many players scored below and the same
  async daily(db, b) {
    // a day whose prompts were swapped is dealt again: each deal is compared on its own, saved as "2026-12-23#2"
    const deal = int(b.deal ?? 1, 9), date = checkDay(b.day), day = deal > 1 ? `${date}#${deal}` : date;
    const pid = await playerId(b.t), score = checkScore('daily', b.score, 7);
    const put = await db.prepare(`INSERT OR IGNORE INTO scores (mode, day, pid, score, n, at) VALUES ('daily', ?1, ?2, ?3, 7, ?4)`).bind(day, pid, score, Date.now()).run();
    if (put.meta.changes) await db.batch([
      savePlayer(db, pid, label(b.name)),
      db.prepare(`INSERT INTO daily_hist (day, score, c) VALUES (?1, ?2, 1) ON CONFLICT (day, score) DO UPDATE SET c = c + 1`).bind(day, score),
    ]);
    const [own, h] = await db.batch([
      db.prepare(`SELECT score FROM scores WHERE mode = 'daily' AND day = ?1 AND pid = ?2`).bind(day, pid),
      db.prepare(`SELECT score, c FROM daily_hist WHERE day = ?1`).bind(day),
    ]);
    const s = own.results[0].score, sum = (f) => h.results.filter(f).reduce((a, r) => a + r.c, 0);
    return { others: sum(() => true) - 1, below: sum((r) => r.score < s), equal: sum((r) => r.score === s) - 1 };
  },
  // visits and games started or finished: only a total per day, with no player attached
  async count(db, b) {
    if (!COUNTS.has(b.what)) throw new Bad('bad count');
    await db.prepare(`INSERT INTO counts (day, what, c) VALUES (?1, ?2, 1) ON CONFLICT (day, what) DO UPDATE SET c = c + 1`).bind(checkDay(b.day), b.what).run();
    return { ok: true };
  },
  // feedback: written here, read only in the Cloudflare dashboard (see README). Up to 10 notes a day per player and 500 in all.
  async feedback(db, b) {
    const pid = await playerId(b.t), now = Date.now(), DAY = 864e5;
    const note = typeof b.note === 'string' ? b.note.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim() : '';
    if (!note) throw new Bad('Write something first.');
    if (note.length > 800) throw new Bad('Keep it under 800 characters.');
    const mode = ['home', 'daily', 'past', 'inf', 'dm'].includes(b.mode) ? b.mode : '', day = /^\d{4}-\d\d-\d\d$/.test(b.day) ? b.day : '';
    const put = await db.prepare(`INSERT INTO feedback (pid, at, mode, day, note) SELECT ?1, ?2, ?3, ?4, ?5
      WHERE (SELECT COUNT(*) FROM feedback WHERE at > ?6 AND pid = ?1) < 10 AND (SELECT COUNT(*) FROM feedback WHERE at > ?6) < 500`).bind(pid, now, mode, day, note, now - DAY).run();
    if (!put.meta.changes) throw new Bad('The feedback box is full for today. Try again tomorrow.', 429);
    return { ok: true };
  },
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
    const route = url.pathname.slice(5);
    try {
      if (!Object.hasOwn(ROUTES, route)) throw new Bad('not found', 404);
      if (req.method !== 'POST') throw new Bad('use POST', 405);
      const origin = req.headers.get('origin');
      if (origin && origin !== url.origin) throw new Bad('wrong site', 403);
      if (!env.DB) throw new Bad('The database is not connected yet.', 503);
      throttle(req.headers.get('cf-connecting-ip') || 'local');
      const text = await req.text();
      if (text.length > 2000) throw new Bad('too big', 413);
      let body;
      try { body = JSON.parse(text); } catch { throw new Bad('bad request'); }
      if (!body || typeof body !== 'object') throw new Bad('bad request');
      await setup(env.DB);
      return json(await ROUTES[route](env.DB, body));
    } catch (e) {
      if (e instanceof Bad) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'The server is having trouble right now.' }, 500);
    }
  },
};
