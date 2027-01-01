// What X-RAY concludes from a university overview. Pure and small: numbers in, findings out, each with its evidence.
// It only uses what a monitor key can see, so it never knows which staff were made weak on purpose.
const median = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
export const RULES = { least: 20, z: 4, slow: 1.6, slips: 2.5, chance: 1e-5, spread: 0.36, load: 0.85, late: 0.2 };
/** Chance of at least k failures in n tasks when the true rate is p. Exact, because small numbers fooled the usual shortcut. */
export function tail(k, n, p) {
  if (!Number.isInteger(k) || !Number.isInteger(n) || n < 0 || !Number.isFinite(p) || p < 0 || p > 1) throw new RangeError('invalid binomial arguments');
  if (k <= 0) return 1;
  if (k > n || p === 0) return 0;
  if (p === 1) return 1;
  let log = 0, sum = 0;
  for (let i = 0; i <= n; i++) { if (i >= k) sum += Math.exp(log + i * Math.log(p) + (n - i) * Math.log1p(-p)); log += Math.log(n - i) - Math.log(i + 1); }
  return Math.min(1, sum);
}

/** Compares every agent with colleagues at the same desk. An agent with too little work gets no verdict at all. */
export function agents(o, R = RULES) {
  const out = [];
  for (const desk of new Set(o.agents.map(a => a.desk))) {
    const all = o.agents.filter(a => a.desk === desk && a.done + a.failed >= R.least);
    if (all.length < 3) continue;
    for (const a of all) {
      const peers = all.filter(x => x !== a), n = a.done + a.failed;
      const pace = a.pace / median(peers.map(p => p.pace)), zPace = Math.log(pace) * Math.sqrt(n) / R.spread;
      // the colleagues' own rate, pulled towards 3% while they have done little
      const base = (peers.reduce((k, p) => k + p.failed, 0) + 3) / (peers.reduce((k, p) => k + p.done + p.failed, 0) + 100);
      const rate = a.failed / n, chance = tail(a.failed, n, base);
      if (pace > R.slow && zPace > R.z) out.push({ id: a.id, fa: a.fa, en: a.en, unit: a.unit, how: 'slow', times: pace, z: zPace, n });
      if (rate > R.slips * base && chance < R.chance) out.push({ id: a.id, fa: a.fa, en: a.en, unit: a.unit, how: 'slips', times: rate / base, rate, chance, z: Math.min(40, -Math.log10(Math.max(chance, 1e-40))), n });
    }
  }
  return out.sort((a, b) => b.z - a.z);
}

export function desks(o, R = RULES) {
  return o.desks.filter(d => d.ended >= R.least).map(d => ({ ...d, share: d.late / d.ended, need: d.load > R.load ? Math.ceil(d.active * d.load / 0.75) : null }))
    .filter(d => d.share > R.late || d.load > R.load).sort((a, b) => b.share * b.ended - a.share * a.ended);
}

/** 0 to 100, or null when there is not enough finished work to say anything. */
export function score(o) {
  const n = o.total.ended, asked = o.total.asked;
  const observed = Number.isInteger(n) && n >= 0 && Number.isInteger(asked) && asked >= n;
  const coverage = { asked: observed ? asked : null, ended: Number.isInteger(n) && n >= 0 ? n : null, outstanding: observed ? asked - n : null, finishedShare: observed && asked ? n / asked : null, scope: 'attempt counters in current overview; not a complete request cohort' };
  if (!Number.isInteger(n) || n < 100) return { value: null, parts: null, n, coverage };
  if ((asked != null && !observed) || ![o.total.failed,o.total.late].every(x => Number.isInteger(x) && x >= 0 && x <= n) ||
      !Number.isFinite(o.staff) || o.staff < 0 || !Number.isFinite(o.mood) || o.mood < 0 || o.mood > 1 ||
      !Array.isArray(o.desks) || !o.desks.every(d => Number.isInteger(d.waiting) && d.waiting >= 0)) return { value: null, parts: null, n, coverage, reason: 'invalid-overview' };
  const waiting = o.desks.reduce((k, d) => k + d.waiting, 0);
  const parts = { onTime: 1 - o.total.late / n, correct: Math.max(0, 1 - 5 * o.total.failed / n), flow: 1 / (1 + waiting / Math.max(1, o.staff * 4)), mood: o.mood };
  return { value: Math.round(100 * (0.35 * parts.onTime + 0.25 * parts.correct + 0.2 * parts.flow + 0.2 * parts.mood)), parts, n, coverage };
}
export const evaluate = o => ({ at: o.at, source: o.source, score: score(o), agents: agents(o), desks: desks(o) });
/** How well the findings match a list of staff who were made weak on purpose. */
export function check(found, planted) {
  const exact = (a,b) => a.id === b.id && a.how === b.how;
  const hit = planted.filter(p => found.some(f => exact(f,p))), wrong = found.filter(f => !planted.some(p => exact(f,p)));
  return { planted: planted.length, found: hit.length, wrong: wrong.length, missed: planted.filter(p => !hit.includes(p)) };
}
