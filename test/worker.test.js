import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

// D1 is SQLite underneath, so these tests run the Worker's real SQL against an in-memory SQLite database
function fakeD1() {
  const db = new DatabaseSync(':memory:');
  const prepare = (sql, args = []) => ({
    bind: (...a) => prepare(sql, a),
    async run() {
      const s = db.prepare(sql);
      if (/^\s*SELECT/i.test(sql)) return { results: s.all(...args), meta: { changes: 0 } };
      return { results: [], meta: { changes: Number(s.run(...args).changes) } };
    },
  });
  return { prepare, batch: async (all) => { const out = []; for (const s of all) out.push(await s.run()); return out; }, raw: db };
}

// the Worker remembers that its tables exist and how often each visitor called, so every test loads its own copy
let copies = 0;
async function site() {
  const { default: worker } = await import(`../src/worker.js?copy=${++copies}`);
  const DB = fakeD1();
  const send = async (path, body, { ip = '1.1.1.1', origin = 'https://valtrivia.net', method = 'POST' } = {}) => {
    const res = await worker.fetch(new Request('https://valtrivia.net/api/' + path, {
      method, headers: { origin, 'cf-connecting-ip': ip }, body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }), { DB });
    return { status: res.status, data: await res.json() };
  };
  return { send, DB };
}
const player = (n) => n.toString(16).padStart(32, '0');
const today = () => new Date().toISOString().slice(0, 10);

test('the daily says how many players scored below and the same', async () => {
  const { send } = await site();
  for (const [i, score] of [1000, 2000, 2000, 3000].entries()) await send('daily', { t: player(i), day: today(), score });
  const { status, data } = await send('daily', { t: player(9), day: today(), score: 2000 });
  assert.equal(status, 200);
  assert.deepEqual(data, { others: 4, below: 1, equal: 2 });
});

test("only a player's first daily score counts", async () => {
  const { send, DB } = await site();
  await send('daily', { t: player(1), day: today(), score: 1000 });
  await send('daily', { t: player(1), day: today(), score: 7000 });
  assert.deepEqual(DB.raw.prepare('SELECT score FROM scores').all().map((r) => r.score), [1000]);
});

test('Infinity keeps the best score', async () => {
  const { send, DB } = await site();
  for (const score of [500, 900, 700]) await send('score', { t: player(1), mode: 'inf', score, n: 3 });
  assert.deepEqual(DB.raw.prepare('SELECT score FROM scores').all().map((r) => r.score), [900]);
});

test('impossible scores are refused', async () => {
  const { send } = await site();
  for (const score of [7750, -50, 1234, 1.5, '1000', null]) {
    assert.equal((await send('daily', { t: player(1), day: today(), score })).status, 400, String(score));
  }
});

test('bad requests are refused', async () => {
  const { send } = await site();
  const good = { t: player(1), day: today(), score: 1000 };
  assert.equal((await send('daily', { ...good, t: 'me' })).status, 400);
  assert.equal((await send('daily', { ...good, day: '2020-01-01' })).status, 400);
  assert.equal((await send('daily', 'not json')).status, 400);
  assert.equal((await send('daily', 'x'.repeat(2001))).status, 413);
  assert.equal((await send('daily', good, { origin: 'https://example.com' })).status, 403);
  assert.equal((await send('daily', null, { method: 'GET' })).status, 405);
  assert.equal((await send('nothing-here', good)).status, 404);
});

test('a visitor who sends too much is slowed down, and others are not', async () => {
  const { send } = await site();
  const hit = (ip) => send('count', { what: 'share', day: today() }, { ip });
  for (let i = 0; i < 40; i++) assert.equal((await hit('1.1.1.1')).status, 200);
  assert.equal((await hit('1.1.1.1')).status, 429);
  assert.equal((await hit('2.2.2.2')).status, 200);
});

test('the player ID is stored scrambled', async () => {
  const { send, DB } = await site();
  await send('daily', { t: player(1), day: today(), score: 1000 });
  const [{ pid }] = DB.raw.prepare('SELECT pid FROM players').all();
  assert.match(pid, /^[0-9a-f]{32}$/);
  assert.notEqual(pid, player(1));
});
