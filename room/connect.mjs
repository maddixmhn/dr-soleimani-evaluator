// Ways to reach a university. Each returns { name, view(), events() }. Read only: X-RAY never sends a command.
const clean = url => { const u = new URL(url.trim()); if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('bad address'); if (u.protocol === 'http:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) && !/\.local$|^10\.|^192\.168\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(u.hostname)) throw new Error('use https outside your own network'); return u.href.replace(/\/$/, ''); };
function publicData(key, value) {
  if (/^(planted|weakstaff|answersheet|groundtruth|weakagents|isweak)$/i.test(key.replace(/[_-]/g, ''))) throw Error('Unexpected answer sheet')
  return value
}
async function ask(url, key, body, fetcher = fetch) {
  const r = await fetcher(url, { redirect: "error", method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(12000), headers: { ...(key && { authorization: `Bearer ${key}` }), ...(body && { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }) }, body: body && JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error(r.status === 401 ? 'key refused' : `answered ${r.status}`), { status: r.status });
  const text = await r.text(), line = /^data: (.+)$/m.exec(text); return JSON.parse(line && !text.trimStart().startsWith('{') ? line[1] : text, publicData);
}
export function api({ url, key }, fetcher) { const base = clean(url); return { name: 'API', view: () => ask(`${base}/api/university`, key, null, fetcher), events: async after => (await ask(`${base}/api/university/events?after=${encodeURIComponent(after)}`, key, null, fetcher)).events }; }
export function mcp({ url, key }, fetcher) {
  let id = 0; const base = clean(url), at = /\/mcp$/.test(base) ? base : `${base}/mcp`;
  const rpc = async (method, params) => { const j = await ask(at, key, { jsonrpc: '2.0', id: ++id, method, params }, fetcher); if (j.error) throw new Error(j.error.message); return j.result; };
  const tool = async (name, args = {}) => { const r = await rpc('tools/call', { name, arguments: args }); if (r.isError) throw new Error(r.content?.[0]?.text ?? 'tool failed'); return JSON.parse(r.content[0].text, publicData); };
  let ready; const start = () => (ready ??= (async () => { await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'perkan', version: '1' } }); const { tools } = await rpc('tools/list', {}); if (!tools.some(t => t.name === 'university_overview')) throw new Error('this server has no university_overview tool'); })().catch(e => { ready = null; throw e; }));
  return { name: 'MCP', view: async () => { await start(); return tool('university_overview'); }, events: async after => { await start(); return tool('university_events', { after }); } };
}
/** The demonstration runs FaranLMS's own published simulation in this page, at one day per second. */
export async function demo(origin = 'https://faranlms.vercel.app') {
  const { createUniversity } = await import(`${origin}/campus/sim.mjs`); let list = []; const u = createUniversity({ pressure: 2, seed: Math.floor(Math.random() * 1e6), onEvent: e => { if (list.length < 500) list.push(e); } });
  const timer = setInterval(() => { if (!u.advance(360)) clearInterval(timer); }, 250);
  return { name: 'demo', view: async () => JSON.parse(JSON.stringify(u.overview()), publicData), events: async () => list.splice(0), stop: () => clearInterval(timer) };
}
