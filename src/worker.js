// Valorillion's website: Cloudflare serves the game from /public, and this file answers /api/*.
// It keeps the leaderboards in a D1 database (binding: DB). Tables are created on first use.
//
// What is stored: a one-way hash of a random ID the browser made up, the nickname, scores, and feedback notes.
// No accounts, emails or IP addresses.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS players (pid TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS scores (mode TEXT NOT NULL, day TEXT NOT NULL, pid TEXT NOT NULL, score INTEGER NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (mode, day, pid))`,
  `CREATE INDEX IF NOT EXISTS scores_rank ON scores (mode, day, score DESC, at)`,
  // how many players finished a day's seven on each score: keeps the percentile cheap however many people play
  `CREATE TABLE IF NOT EXISTS daily_hist (day TEXT NOT NULL, score INTEGER NOT NULL, c INTEGER NOT NULL, PRIMARY KEY (day, score))`,
  `CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, at INTEGER NOT NULL, mode TEXT NOT NULL, day TEXT NOT NULL, note TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS feedback_at ON feedback (at)`,
];
let ready = null;
const setup = (db) => (ready ??= db.batch(SCHEMA.map((s) => db.prepare(s))).catch((e) => { ready = null; throw e; }));

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
class Bad extends Error { constructor(message, status = 400) { super(message); this.status = status; } }

async function playerId(token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{32}$/.test(token)) throw new Bad('bad player');
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vl:' + token));
  return [...new Uint8Array(h)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// nicknames: 3 to 18 letters, digits, spaces, dashes or underscores. The word list is ROT13 so it isn't spelled out here.
const plain = (list) => list.split(' ').map((w) => w.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97)));
const ANYWHERE = plain('shpx fuvg phag ovgpu avttre avttn snttbg snttvg ergneq juber fyhg cbea encvfg uvgyre anmv cravf intvan qvyqb pbpxfhpx chffl nffubyr genaal');
const WHOLE = plain('crqb encr puvax fcvp xvxr snt pbpx qvpx wrex');   // only as the whole name, so Torpedo and Spice are fine
const RESERVED = /^(riot|riotgames|admin|moderator|mod|official|valorant|valorillion|you)$/;
function cleanName(raw) {
  const name = String(raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!/^[\p{L}\p{N} _-]{3,18}$/u.test(name)) throw new Bad('Use 3 to 18 letters, numbers, spaces, dashes or underscores.');
  const flat = name.toLowerCase().normalize('NFD').replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  if (RESERVED.test(flat) || ANYWHERE.some((w) => flat.includes(w)) || WHOLE.some((w) => flat === w || flat === w + 's')) throw new Bad('Pick a different name.');
  return name;
}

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

const savePlayer = (db, pid, name) =>
  db.prepare(`INSERT INTO players (pid, name, at) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET name = excluded.name`).bind(pid, name, Date.now());

const ROUTES = {
  // Infinity and Deathmatch: keep the best score, send back the top 10 and where this player stands
  async score(db, b) {
    const pid = await playerId(b.t), mode = b.mode;
    if (mode !== 'inf' && mode !== 'dm') throw new Bad('bad mode');
    const day = mode === 'dm' ? checkDay(b.day) : '', n = int(b.n, 5000), score = checkScore(mode, b.score, n);
    if (score > 0) {
      await db.batch([
        savePlayer(db, pid, cleanName(b.name)),
        db.prepare(`INSERT INTO scores (mode, day, pid, score, n, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
          ON CONFLICT (mode, day, pid) DO UPDATE SET score = excluded.score, n = excluded.n, at = excluded.at WHERE excluded.score > scores.score`).bind(mode, day, pid, score, n, Date.now()),
      ]);
    }
    const [top, mine] = await db.batch([
      db.prepare(`SELECT s.pid, p.name, s.score, s.n FROM scores s JOIN players p ON p.pid = s.pid WHERE s.mode = ?1 AND s.day = ?2 ORDER BY s.score DESC, s.at LIMIT 10`).bind(mode, day),
      db.prepare(`SELECT score, n FROM scores WHERE mode = ?1 AND day = ?2 AND pid = ?3`).bind(mode, day, pid),
    ]);
    let me = mine.results[0] || null;
    if (me) {
      const above = await db.prepare(`SELECT COUNT(*) AS c FROM (SELECT 1 FROM scores WHERE mode = ?1 AND day = ?2 AND score > ?3 LIMIT 1000)`).bind(mode, day, me.score).first();
      me = { score: me.score, n: me.n, rank: above.c >= 1000 ? '1000+' : above.c + 1 };
    }
    return { top: top.results.map((r) => ({ name: r.name, score: r.score, n: r.n, me: r.pid === pid })), me };
  },
  // the daily: only the first finish counts, then compare it with everyone else's
  async daily(db, b) {
    const pid = await playerId(b.t), day = checkDay(b.day), score = checkScore('daily', b.score, 7);
    const put = await db.prepare(`INSERT OR IGNORE INTO scores (mode, day, pid, score, n, at) VALUES ('daily', ?1, ?2, ?3, 7, ?4)`).bind(day, pid, score, Date.now()).run();
    if (put.meta.changes) await db.prepare(`INSERT INTO daily_hist (day, score, c) VALUES (?1, ?2, 1) ON CONFLICT (day, score) DO UPDATE SET c = c + 1`).bind(day, score).run();
    const [own, h] = await db.batch([
      db.prepare(`SELECT score FROM scores WHERE mode = 'daily' AND day = ?1 AND pid = ?2`).bind(day, pid),
      db.prepare(`SELECT score, c FROM daily_hist WHERE day = ?1`).bind(day),
    ]);
    const s = own.results[0].score, sum = (f) => h.results.filter(f).reduce((a, r) => a + r.c, 0);
    return { others: sum(() => true) - 1, below: sum((r) => r.score < s), equal: sum((r) => r.score === s) - 1 };
  },
  async name(db, b) {
    const pid = await playerId(b.t), name = cleanName(b.name);
    await db.prepare(`UPDATE players SET name = ?2 WHERE pid = ?1`).bind(pid, name).run();
    return { name };
  },
  // feedback: written here, read only in the Cloudflare dashboard (see README). Up to 10 notes a day per player and 500 in all.
  async feedback(db, b) {
    const pid = await playerId(b.t), now = Date.now(), DAY = 864e5;
    const note = typeof b.note === 'string' ? b.note.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim() : '';
    if (!note) throw new Bad('Write something first.');
    if (note.length > 800) throw new Bad('Keep it under 800 characters.');
    const mode = ['daily', 'past', 'inf', 'dm'].includes(b.mode) ? b.mode : '', day = /^\d{4}-\d\d-\d\d$/.test(b.day) ? b.day : '';
    const put = await db.prepare(`INSERT INTO feedback (pid, at, mode, day, note) SELECT ?1, ?2, ?3, ?4, ?5
      WHERE (SELECT COUNT(*) FROM feedback WHERE at > ?6 AND pid = ?1) < 10 AND (SELECT COUNT(*) FROM feedback WHERE at > ?6) < 500`).bind(pid, now, mode, day, note, now - DAY).run();
    if (!put.meta.changes) throw new Bad('The feedback box is full for today. Try again tomorrow.', 429);
    return { ok: true };
  },
  async forget(db, b) {
    const pid = await playerId(b.t);
    await db.batch([
      db.prepare(`UPDATE daily_hist SET c = c - 1 WHERE c > 0 AND (day, score) IN (SELECT day, score FROM scores WHERE mode = 'daily' AND pid = ?1)`).bind(pid),
      db.prepare(`DELETE FROM scores WHERE pid = ?1`).bind(pid),
      db.prepare(`DELETE FROM players WHERE pid = ?1`).bind(pid),
      db.prepare(`DELETE FROM feedback WHERE pid = ?1`).bind(pid),
    ]);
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
      if (!env.DB) throw new Bad('The leaderboard database is not connected yet.', 503);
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
