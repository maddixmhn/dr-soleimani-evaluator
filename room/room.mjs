import { evaluate, agents as weakOf } from './evaluate.mjs';
import { api, mcp, demo } from './connect.mjs';
const $ = id => document.getElementById(id); let en = true; try { en = localStorage.getItem('lang') !== 'fa'; } catch {}
const W = {
  connect: ['اتصال', 'Connect'], score: ['نمرهٔ آموزشیِ کارهای بسته', 'Heuristic score of finished work'], parts: ['نمره از کجا آمده', 'Where the score comes from'], trend: ['صف‌ها در طول نیمسال', 'Queues through the term'],
  weakTitle: ['کارکنانی که باید بررسی شوند', 'Staff to look into'], weakText: ['هر نفر فقط با همکاران همان میز مقایسه می‌شود و تا بیست کار تمام‌شده نداشته باشد دربارهٔ او حرفی زده نمی‌شود.', 'Each person is compared only with colleagues at the same desk, and nothing is said about anyone with fewer than twenty finished tasks.'],
  jam: ['گلوگاه‌ها', 'Bottlenecks'], jamText: ['میزهایی که دیر جواب می‌دهند یا دیگر وقت خالی ندارند.', 'Desks that answer late or have no free time left.'], everyone: ['یک نگاه به همه', 'Everyone at a glance'], everyoneText: ['خانه‌های با کادر قرمز همان افراد فهرست بالا هستند.', 'Tiles with a red frame are the people listed above.'],
  save: ['ذخیرهٔ گزارش', 'Save the report'], print: ['چاپ', 'Print'], home: ['صفحهٔ اصلی', 'Home'],
  connectText: ['\u2066X-RAY\u2069 فقط نگاه می‌کند و هیچ فرمانی نمی‌فرستد. کلید «monitor» کافی است و جایی ذخیره نمی‌شود.', 'X-RAY only looks and never sends a command. The "monitor" key is enough, and it is not stored anywhere.'], how: ['روش', 'Method'], howDemo: ['نمایش زنده، بدون نصب', 'Live demo, nothing to install'], howApi: ['نشانی کمپوس (همین کامپیوتر، شبکه، Cloudflare یا Tailscale)', 'Campus address (this computer, network, Cloudflare or Tailscale)'], address: ['نشانی', 'Address'], key: ['کلید monitor', 'Monitor key'], go: ['وصل شو', 'Connect'], cancel: ['انصراف', 'Cancel'],
  reviewTitle: ['نظر و نمرهٔ استاد', 'The professor’s review'], reviewText: ['نمره بلافاصله در میانگین می‌آید. متن نظر پس از تأیید صاحب پروژه نمایش داده می‌شود.', 'Your score counts at once. The text appears after the owner approves it.'], project: ['پروژه', 'Project'], name: ['نام', 'Name'], role: ['سمت یا درس', 'Role or course'], stars: ['نمره از ۵', 'Score out of 5'], words: ['نظر', 'Comments'], send: ['ثبت نظر', 'Send'], reviews: ['نظرهای ثبت‌شده', 'Reviews so far'],
  slow: ['کندتر از همکاران', 'Slower than colleagues'], slips: ['پرخطاتر از همکاران', 'More mistakes than colleagues'], few: ['هنوز کار کافی برای نمره‌دادن انجام نشده است.', 'Not enough finished work to give a score yet.'], none: ['تا این لحظه موردی پیدا نشده است.', 'Nothing found so far.'], off: ['شبیه‌سازی در کمپوس روشن نیست. مدیر باید نیمسال را شروع کند.', 'The simulation is not running. The admin has to start the term.'], lost: ['ارتباط برقرار نیست', 'No connection'],
}, t = k => W[k][en ? 1 : 0];
const PARTS = { onTime: ['سر وقت بودن', 'On time'], correct: ['درستی کار', 'Correct work'], flow: ['خلوتی صف', 'Free queues'], mood: ['رضایت دانشجو', 'Student satisfaction'] };
const loc = () => en ? 'en' : 'fa', n = (v, d = 0) => new Intl.NumberFormat(loc(), { maximumFractionDigits: d }).format(v), pc = v => new Intl.NumberFormat(loc(), { style: 'percent' }).format(v);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const svg = (tag, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
let source = null, view = null, result = null, shown = 0;

function gauge(v) {
  const g = $('gauge'), arc = f => { const a = Math.PI * (0.75 + 1.5 * f); return [100 + 84 * Math.cos(a), 100 + 84 * Math.sin(a)]; };
  if (!g.childNodes.length) { for (let i = 0; i <= 60; i++) { const [x, y] = arc(i / 60), l = i % 10 ? 0.93 : 0.87; g.append(svg('line', { x1: x, y1: y, x2: 100 + (x - 100) * l, y2: 100 + (y - 100) * l, 'stroke-width': i % 10 ? 1.6 : 2.6, 'stroke-linecap': 'round' })); } }
  [...g.children].forEach((e, i) => e.setAttribute('stroke', v !== null && i / 60 <= v / 100 ? (v < 50 ? '#999' : v < 75 ? '#ccc' : '#fafafa') : '#333'));
}
const person = a => en ? a.en : a.fa;
const deskName = d => { const a = view.agents.find(x => x.desk === d.desk); return person(a).replace(/ \d+$/, ''); };
function why(f) {
  return f.how === 'slow' ? (en ? `Takes ${n(f.times, 1)} times as long as the others, over ${n(f.n)} tasks.` : `در ${n(f.n)} کار، ${n(f.times, 1)} برابر دیگران وقت برده است.`)
    : (en ? `${pc(f.rate)} of ${n(f.n)} tasks went wrong, ${n(f.times, 1)} times the others.` : `${pc(f.rate)} از ${n(f.n)} کار اشتباه بوده، ${n(f.times, 1)} برابر دیگران.`);
}
function paint() {
  if (!view?.desks) return; result = evaluate(view); const s = result.score;
  $('when').textContent = `${source.name === 'demo' ? (en ? 'Live demo' : 'نمایش زنده') : source.name} · ${en ? 'Week' : 'هفتهٔ'} ${n(view.week)} · ${n(view.students)} ${en ? 'students' : 'دانشجو'} · ${n(view.staff)} ${en ? 'staff' : 'نفر کارکنان'}`;
  shown = s.value === null ? 0 : shown + (s.value - shown) * 0.5; gauge(s.value === null ? null : shown); $('score').textContent = s.value === null ? '–' : n(shown); $('scoreNote').textContent = s.value === null ? (s.reason === 'invalid-overview' ? (en ? 'Invalid counters; score withheld.' : 'شمارنده‌های ناسازگار؛ نمره محاسبه نشد.') : t('few')) : `${n(s.n)} ${en ? 'finished attempts; not cohort SLA' : 'تلاش بسته؛ نه SLA کل درخواست‌ها'}${s.coverage.finishedShare === null ? '' : (en ? ` · ${n(s.coverage.outstanding)} outstanding reported attempts` : ` · ${n(s.coverage.outstanding)} تلاش باقی‌مانده طبق شمارنده`)}`;
  $('parts').replaceChildren(...(s.parts ? Object.entries(s.parts) : []).map(([k, v]) => el('div', { className: 'pair' }, PARTS[k][en ? 1 : 0], el('b', { className: `num ${v < 0.5 ? 'bad' : v < 0.75 ? 'warn' : ''}`, textContent: pc(v) }))));
  const top = Math.max(10, ...view.history.map(p => p.waiting)); $('trend').replaceChildren(svg('path', { d: view.history.map((p, i) => `${i ? 'L' : 'M'}${p.day} ${98 - 94 * p.waiting / top}`).join('') || 'M0 98' })); $('trendNote').textContent = `${en ? 'Longest queue so far' : 'بیشترین صف تا حالا'}: ${n(Math.max(0, ...view.history.map(p => p.waiting)))}`; $('trend').setAttribute('aria-label', $('trendNote').textContent);
  $('weak').replaceChildren(...(result.agents.length ? result.agents.map(f => el('li', {}, el('b', { textContent: `${person(f)} · ${t(f.how)}` }), el('span', { textContent: why(f) }))) : [el('li', { textContent: t('none') })]));
  $('jams').replaceChildren(...(result.desks.length ? result.desks.map(d => el('li', {}, el('b', { textContent: deskName(d) }), el('span', { textContent: `${en ? 'Late' : 'دیرکرد'} ${pc(d.share)} · ${en ? 'waiting' : 'در صف'} ${n(d.waiting)} · ${en ? 'load' : 'بار کار'} ${pc(Math.min(1, d.load))}${d.need ? (en ? ` · needs about ${n(d.need)} people instead of ${n(d.active)}` : ` · به‌جای ${n(d.active)} نفر حدود ${n(d.need)} نفر لازم دارد`) : ''}` }))) : [el('li', { textContent: t('none') })]));
  const flagged = new Map(result.agents.map(f => [f.id, f])), box = $('people');
  if (box.children.length !== view.agents.length) box.replaceChildren(...view.agents.map(a => el('button', { onclick: () => open(a.id) }, el('i')))); [...box.children].forEach((b, i) => { const a = view.agents[i]; b.title = person(a); b.setAttribute('aria-label', person(a) + (flagged.has(a.id) ? `, ${t(flagged.get(a.id).how)}` : '')); b.className = `${flagged.has(a.id) ? 'flag' : ''} ${a.paused ? 'off' : ''}`; b.firstChild.style.height = `${Math.min(100, a.load * 100)}%`; });
}
function open(id) { const a = view.agents.find(x => x.id === id), f = weakOf(view).find(x => x.id === id), d = $('card'), row = (k, v) => el('div', { className: 'pair' }, k, el('b', { className: 'num', textContent: v })); d.replaceChildren(el('h2', { textContent: person(a) }), row(en ? 'Finished' : 'انجام‌شده', n(a.done)), row(en ? 'Mistakes' : 'خطا', n(a.failed)), row(en ? 'Time against usual' : 'زمان نسبت به معمول', a.pace ? `${n(a.pace, 2)}×` : '–'), row(en ? 'Time at work' : 'سهم وقت در کار', pc(Math.min(1, a.load))), el('p', { textContent: f ? why(f) : t('none') }), el('button', { textContent: t('cancel'), onclick: () => d.close() })); d.showModal(); }
async function loop() { const mine = source; try { const v = await mine.view(); if (mine !== source) return; if (v.off) $('when').textContent = t('off'); else { view = v; paint(); } } catch (e) { if (mine === source) $('when').textContent = `${t('lost')}: ${e.message}`; } if (mine === source) setTimeout(loop, 1000); }
function use(s) { source?.stop?.(); source = s; view = result = null; shown = 0; $('people').replaceChildren(); loop(); }
function words() { document.documentElement.lang = loc(); document.documentElement.dir = en ? 'ltr' : 'rtl'; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); }); $('lang').textContent = en ? 'فارسی' : 'English'; $('lang').lang = en ? 'fa' : 'en'; document.querySelectorAll('.stars label').forEach((l, i) => { l.lastChild.textContent = n(i + 1); }); paint(); reviews(); }

const f = $('connectForm').elements;
$('plug').onclick = () => $('connect').showModal(); $('cancel').onclick = () => $('connect').close(); f.how.onchange = () => { $('far').hidden = f.how.value === 'demo'; };
$('connectForm').onsubmit = async e => { e.preventDefault(); $('connectNote').textContent = '…'; try { const s = f.how.value === 'demo' ? await demo() : (f.how.value === 'mcp' ? mcp : api)({ url: f.url.value, key: f.key.value.trim() }); await s.view(); f.key.value = ''; $('connectNote').textContent = ''; $('connect').close(); use(s); } catch (x) { $('connectNote').textContent = `${t('lost')}: ${x.message}`; } };
// The start script of FaranLMS opens this page with the address and the read-only key after #. That part never leaves the browser.
const link = new URLSearchParams(location.hash.slice(1));
if (link.get('connect')) { f.how.value = 'api'; f.url.value = link.get('connect'); f.key.value = link.get('key') ?? ''; $('far').hidden = false; history.replaceState(null, '', location.pathname + location.search); $('connect').showModal(); $('connectForm').requestSubmit(); }
$('save').onclick = () => { if (!result) return; const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ schema: 'sievert/v1', made: new Date().toISOString(), university: { source: view.source, seed: view.seed, students: view.students, week: view.week, total: view.total }, ...result }, null, 2)], { type: 'application/json' })), download: `perkan-week-${view.week}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
$('print').onclick = () => print(); $('lang').onclick = () => { en = !en; try { localStorage.setItem('lang', loc()); } catch {} words(); };

for (let i = 1; i <= 5; i++) document.querySelector('.stars').append(el('label', {}, el('input', { type: 'radio', name: 'score', value: i, required: true }), ''+i));
const REVIEWS = `${location.origin === 'https://localhost' ? 'https://x-ray-eval.vercel.app' : ''}/api/reviews`; // the Android app runs on https://localhost, without a server
async function reviews() {
  try { const r = await fetch(REVIEWS); if (!r.ok) throw 0; const j = await r.json();
    $('reviews').replaceChildren(...j.projects.map(p => el('div', { className: 'pair' }, p.id === 'faran' ? 'FaranLMS' : 'X-RAY', el('b', { className: 'num', textContent: p.count ? `${n(p.average, 1)} / ${n(5)} · ${n(p.count)} ${en ? 'reviews' : 'نظر'}` : (en ? 'No reviews yet' : 'هنوز نظری ثبت نشده') }))), ...j.reviews.map(v => el('p', {}, el('b', { textContent: `${v.name}${v.role ? `، ${v.role}` : ''}: ` }), v.text)));
  } catch { $('reviews').textContent = en ? 'Reviews cannot be loaded now.' : 'نظرها الان بارگذاری نمی‌شوند.'; }
}
$('reviewForm').onsubmit = async e => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.target)); b.score = Number(b.score); const r = await fetch(REVIEWS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).catch(() => null); $('reviewNote').textContent = r?.ok ? (en ? 'Thank you, your review is saved.' : 'سپاسگزارم، نظر شما ثبت شد.') : (en ? 'It was not saved. Please try again later.' : 'ثبت نشد. لطفاً کمی بعد دوباره امتحان کنید.'); if (r?.ok) { e.target.reset(); reviews(); } };
const want = new URLSearchParams(location.search).get('project'); if (want === 'sievert' || want === 'perkan') $('reviewForm').elements.project.value = 'sievert';
words(); if (!link.get('connect')) demo().then(s => source || use(s)).catch(() => { $('when').textContent = t('lost'); });
