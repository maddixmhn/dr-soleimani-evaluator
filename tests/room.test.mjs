import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { agents, desks, score, tail, check } from '../room/evaluate.mjs'; import { api, mcp } from '../room/connect.mjs';
const { make } = createRequire(import.meta.url)('../api/reviews.js');
const a = (id, done, failed, pace) => ({ id, desk: 'd', unit: 'd', fa: id, en: id, done, failed, pace });
test('exact chance matches a hand calculation', () => { assert.ok(Math.abs(tail(2, 3, 0.5) - 0.5) < 1e-12); assert.equal(tail(0, 5, 0.1), 1); assert.ok(Math.abs(tail(5, 5, 0.1) - 1e-5) < 1e-12); });
test('a slow and a careless person are found, the others are left alone', () => {
  const o = { agents: [a('ok1', 100, 2, 1), a('ok2', 98, 3, 1.1), a('ok3', 101, 2, 0.95), a('slow', 60, 1, 2.4), a('bad', 70, 25, 1)] };
  assert.deepEqual(agents(o).map(f => [f.id, f.how]).sort(), [['bad', 'slips'], ['slow', 'slow']]);
});
test('nobody is judged on little work or without colleagues', () => { assert.equal(agents({ agents: [a('x', 5, 5, 9), a('y', 100, 1, 1), a('z', 100, 1, 1)] }).length, 0); assert.equal(agents({ agents: [a('x', 50, 40, 9)] }).length, 0); });
test('no score without enough finished work', () => { assert.equal(score({ total: { ended: 20 }, desks: [] }).value, null); });
test('a full desk gets a number of people', () => { assert.equal(desks({ desks: [{ desk: 'd', ended: 100, late: 50, load: 1, active: 3 }] })[0].need, 4); });
test('the comparison counts hits, misses and wrong names', () => { const c = check([{ id: 'a', how: 'slow' }, { id: 'c', how: 'slow' }], [{ id: 'a', how: 'slow' }, { id: 'b', how: 'slips' }]); assert.deepEqual([c.found, c.wrong, c.missed.length], [1, 1, 1]); });

const reply = b => new Response(typeof b === 'string' ? b : JSON.stringify(b));
test('the key goes in a header, never in the address, and plain http stays at home', async () => {
  let seen; await api({ url: 'http://127.0.0.1:4600/', key: 'k' }, async (u, o) => { seen = [u, o.headers.authorization, o.method]; return reply({}); }).view();
  assert.deepEqual(seen, ['http://127.0.0.1:4600/api/university', 'Bearer k', 'GET']);
  for (const url of ['http://example.com', 'file:///etc/passwd', 'https://a:b@example.com']) assert.throws(() => api({ url, key: 'k' }));
  for (const url of ['https://x.trycloudflare.com', 'http://100.100.1.2:4600', 'http://192.168.1.5:4600']) api({ url, key: 'k' });
});
test('MCP: checks the tool exists and reads both answer styles', async () => {
  const server = tools => async (_, o) => { const m = JSON.parse(o.body), r = m.method === 'tools/list' ? { tools } : m.method === 'tools/call' ? { content: [{ type: 'text', text: '{"week":3}' }] } : {}; return reply(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: r })}\n\n`); };
  assert.equal((await mcp({ url: 'https://x.test' }, server([{ name: 'university_overview' }])).view()).week, 3);
  await assert.rejects(mcp({ url: 'https://x.test' }, server([])).view(), /no university_overview/);
});
test('reviews: checked, limited, and text hidden until approved', async () => {
  const files = new Map(), KEY = 'k'.repeat(30), run = make({ all: async () => [...files.values()].map(x => structuredClone(x)), save: async r => files.set(r.id, r) }, { REVIEW_KEY: KEY });
  const call = async (method, body, headers = {}) => { const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } }; await run({ method, body, headers }, res); return res; };
  const good = { project: 'faran', name: 'Dr Test', score: 5, text: '<b>hi</b>' };
  for (const bad of [{ ...good, score: 6 }, { ...good, project: 'x' }, { ...good, name: '' }, null, { ...good, score: '5' }]) assert.equal((await call('POST', bad)).statusCode, 400);
  assert.equal((await call('POST', good)).statusCode, 201);
  let g = await call('GET'); assert.equal(g.body.projects[0].average, 5); assert.equal(g.body.reviews.length, 0); assert.ok(!JSON.stringify(g.body).includes('hi'));
  const id = [...files.keys()][0]; assert.equal((await call('POST', { id, approved: true })).statusCode, 403);
  assert.equal((await call('POST', { id, approved: true }, { authorization: `Bearer ${KEY}` })).statusCode, 200);
  g = await call('GET'); assert.equal(g.body.reviews[0].text, '<b>hi</b>'); assert.equal(g.body.reviews[0].id, undefined);
  assert.equal((await call('POST', { ...good, website: 'spam' })).statusCode, 200); assert.equal(files.size, 1);
  for (let i = 0; i < 4; i++) await call('POST', good); assert.equal((await call('POST', good)).statusCode, 429);
});

test('reviews: the Android app may read and write them', async () => {
  const run = make({ all: async () => [], save: async () => {} }, {}), head = {};
  const res = { setHeader: (k, v) => { head[k] = v; }, end() {} };
  await run({ method: 'OPTIONS', headers: { origin: 'https://localhost' } }, res);
  assert.equal(res.statusCode, 204);
  assert.equal(head['access-control-allow-origin'], 'https://localhost');
  assert.equal(head['access-control-allow-headers'], 'content-type');
});
