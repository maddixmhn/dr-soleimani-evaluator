// Reviews from professors. Each one is its own private file, so two people can write at the same moment.
// Scores count at once; a text is shown only after the owner approves it with REVIEW_KEY.
const { createHash, randomUUID, timingSafeEqual } = require('node:crypto');
const PROJECTS = ['faran', 'sievert'], ROOT = 'reviews/';
const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
const line = (v, n) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, n);

function check(b) {
  if (!b || typeof b !== 'object') return null;
  const r = { project: b.project, name: line(b.name, 80), role: line(b.role, 80), score: b.score, text: line(b.text, 2000) };
  return PROJECTS.includes(r.project) && r.name.length > 1 && Number.isInteger(r.score) && r.score >= 1 && r.score <= 5 ? r : null;
}
const blobs = () => { const load = import('@vercel/blob'); return {
  async all() { const { list, get } = await load, { blobs: files } = await list({ prefix: ROOT, limit: 500 }); return Promise.all(files.map(async f => JSON.parse(await new Response((await get(f.pathname, { access: 'private', useCache: false })).stream).text()))); },
  async save(r, again) { const { put } = await load; await put(`${ROOT}${r.id}.json`, JSON.stringify(r), { access: 'private', addRandomSuffix: false, allowOverwrite: !!again, contentType: 'application/json' }); },
}; };
function make(store, env = process.env) {
  const seen = new Map();
  return async (req, res) => {
    res.setHeader('access-control-allow-origin', 'https://localhost'); res.setHeader('access-control-allow-headers', 'content-type'); // the Android app
    if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
    const send = (code, body, open) => { res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', open && code === 200 ? 'public, max-age=0, s-maxage=20' : 'no-store'); res.end(JSON.stringify(body)); };
    try {
      const key = /^Bearer (.{20,})$/.exec(req.headers.authorization || '')?.[1], owner = !!(key && env.REVIEW_KEY && same(key, env.REVIEW_KEY));
      if (req.method === 'GET') {
        const all = (await store.all()).sort((a, b) => b.at.localeCompare(a.at));
        const projects = PROJECTS.map(id => { const l = all.filter(r => r.project === id && !r.hidden); return { id, count: l.length, average: l.length ? l.reduce((n, r) => n + r.score, 0) / l.length : null }; });
        return send(200, { projects, reviews: owner ? all : all.filter(r => r.approved && !r.hidden && r.text).map(({ project, name, role, score, text, at }) => ({ project, name, role, score, text, at })) }, !owner);
      }
      if (req.method !== 'POST') { res.setHeader('allow', 'GET, POST'); return send(405, { error: 'method not allowed' }); }
      const b = req.body;
      if (b?.id) { if (!owner) return send(403, { error: 'owner only' }); const r = (await store.all()).find(x => x.id === b.id); if (!r) return send(404, { error: 'not found' }); r.approved = b.approved === true; r.hidden = b.hidden === true; await store.save(r, true); return send(200, { ok: true }); }
      if (b?.website) return send(200, { ok: true }); // a hidden field only a robot fills
      const r = check(b); if (!r) return send(400, { error: 'project, name and a score from 1 to 5 are needed' });
      const who = createHash('sha256').update(String(req.headers['x-forwarded-for'] || '').split(',')[0]).digest('hex'), now = Date.now(), recent = (seen.get(who) || []).filter(x => now - x < 3600000);
      if (recent.length >= 5) return send(429, { error: 'too many reviews, try later' });
      if (seen.size > 5000) seen.clear(); seen.set(who, [...recent, now]);
      if ((await store.all()).length >= 480) return send(507, { error: 'full' });
      await store.save({ id: randomUUID(), at: new Date(now).toISOString(), ...r, approved: false, hidden: false }); send(201, { ok: true });
    } catch (e) { console.error('reviews', e?.name); send(503, { error: 'reviews are not available' }); }
  };
}
module.exports = (req, res) => (module.exports.run ??= make(blobs()))(req, res);
module.exports.make = make;
