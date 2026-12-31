// Contact form backend. POST /api/contact with JSON {name, email, message, website}.
// `website` is a hidden field that people never see, so anything in it is a bot.

const HOUR = 3600e3;
const PER_SENDER = 3;   // messages an hour from one address
const PER_SITE = 60;    // messages an hour in total, so a spread-out flood can't fill the database
const MAX_BODY = 12000;

const reply = (status, body) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}

const clean = (value, max) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max) : '';

export async function contact(request, env, now = Date.now()) {
  if (request.method !== 'POST') return reply(405, { error: 'Use POST.' });

  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return reply(403, { error: 'Wrong site.' });
  if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return reply(415, { error: 'Send JSON.' });

  const raw = await request.text();
  if (raw.length > MAX_BODY) return reply(413, { error: 'That message is too long.' });

  let data;
  try { data = JSON.parse(raw); } catch { return reply(400, { error: 'That was not valid JSON.' }); }
  if (!data || typeof data !== 'object') return reply(400, { error: 'That was not valid JSON.' });

  if (data.website) return reply(200, { ok: true }); // let the bot think it worked

  const name = clean(data.name, 80).replace(/\s+/g, ' ');
  const email = clean(data.email, 200);
  const message = clean(data.message, 4000);
  if (!name) return reply(422, { error: 'Add your name.', field: 'name' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(422, { error: 'Check the email address.', field: 'email' });
  if (message.length < 5) return reply(422, { error: 'Write a short message.', field: 'message' });

  const day = new Date(now).toISOString().slice(0, 10);
  const sender = await hash(`${day}|${request.headers.get('cf-connecting-ip') || 'local'}`);

  // Counting and inserting in one statement means two requests at once can't both slip under the limit.
  const saved = await env.DB.prepare(
    `INSERT INTO messages (created_at, sender, name, email, message)
     SELECT ?1, ?2, ?3, ?4, ?5
     WHERE (SELECT COUNT(*) FROM messages WHERE created_at > ?6 AND sender = ?2) < ?7
       AND (SELECT COUNT(*) FROM messages WHERE created_at > ?6) < ?8`
  ).bind(now, sender, name, email, message, now - HOUR, PER_SENDER, PER_SITE).run();

  if (!saved.meta.changes) return reply(429, { error: 'Too many messages for now. Try again in an hour.' });
  return reply(200, { ok: true });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/contact') {
      try { return await contact(request, env); }
      catch (error) {
        console.error('contact failed', error);
        return reply(500, { error: 'The server could not save that.' });
      }
    }
    if (pathname.startsWith('/api/')) return reply(404, { error: 'Not found.' });
    return env.ASSETS.fetch(request);
  }
};
