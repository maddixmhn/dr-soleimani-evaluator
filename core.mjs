const statuses = new Set(['completed', 'failed', 'blocked', 'cancelled']);

const openStatuses = new Set(['running', 'waiting', 'queued', 'pending', 'new', 'scheduled', 'open']);
const required = ['event_id', 'occurred_at', 'agent_id', 'task_id', 'status'];
const canonical = value => Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']'
  : value !== null && typeof value === 'object' ? '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
  : JSON.stringify(value);
const validTime = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return null;
  const day = value.slice(0, 10), midnight = new Date(day), time = Date.parse(value);
  return Number.isFinite(time) && Number.isFinite(midnight.valueOf()) && midnight.toISOString().slice(0, 10) === day && Number(value.slice(11,13)) < 24 ? time : null;
};
const numeric = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const cmp = (a,b) => a.date - b.date || (a.event_id < b.event_id ? -1 : a.event_id > b.event_id ? 1 : 0);

export function normalizeEvents(input) {
  if (!Array.isArray(input) || input.length > 50_000) throw new Error('Expected an array with at most 50,000 events');
  const flags = [];
  const seen = new Map(), conflicts = new Set();
  let repeats = 0, inversions = 0, previous = -Infinity;
  for (const [index, event] of input.entries()) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) throw new Error(`event ${index + 1} must be an object`);
    const missing = required.filter(key => typeof event[key] !== 'string' || !event[key].trim());
    if (missing.length) throw new Error(`event ${index + 1} missing: ${missing.join(', ')}`);
    const date = validTime(event.occurred_at);
    if (date === null) throw new Error(`invalid occurred_at: ${event.event_id}`);
    if (date < previous) inversions++;
    previous = date;
    for (const key of ['duration_ms','wait_ms','allowed_ms']) {
      if (event[key] != null && !numeric(event[key])) throw new Error(`invalid ${key}: ${event.event_id}`);
    }
    if (event.cost != null && (typeof event.cost !== 'object' || Array.isArray(event.cost) || !numeric(event.cost.amount) || (event.cost.currency != null && (typeof event.cost.currency !== 'string' || !event.cost.currency.trim()))))
      throw new Error(`invalid cost: ${event.event_id}`);
    if (event.schema_version != null && event.schema_version !== '1.0')
      throw new Error(`invalid schema_version: ${event.event_id}`);
    const copy = { ...event, date }, fingerprint = canonical(event);
    const existing = seen.get(event.event_id);
    if (existing) {
      flags.push('duplicate_event_id');
      if (existing.fingerprint === fingerprint) repeats++;
      else conflicts.add(event.event_id);
    } else seen.set(event.event_id, { copy, fingerprint });
  }
  // Never let retransmitted or conflicting observations increase success, cost or evidence.
  const rows = [...seen.values()].map(x => x.copy).filter(event => !conflicts.has(event.event_id)).sort(cmp);
  for (const event of rows) {
    if (!statuses.has(event.status) && !openStatuses.has(event.status)) flags.push('unknown_status');
    if (typeof event.policy_version !== 'string' || !event.policy_version.trim()) flags.push('missing_policy_version');
  }
  return { rows, flags, repeats, conflicts: [...conflicts].sort(), inversions };
}

export function analyze(input) {
  const { rows, flags, repeats, conflicts, inversions } = normalizeEvents(input);
  const known = rows.filter(event => statuses.has(event.status));
  const completed = known.filter(event => event.status === 'completed').length;
  const open = rows.filter(event => openStatuses.has(event.status)).length;
  const taskCounts = new Map();
  for (const event of known) taskCounts.set(event.task_id, (taskCounts.get(event.task_id) || 0) + 1);
  const duplicateExecutions = [...taskCounts.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0);
  const agents = new Map();
  for (const event of known) {
    if (!agents.has(event.agent_id)) agents.set(event.agent_id, []);
    agents.get(event.agent_id).push(event);
  }
  const byAgent = [...agents].map(([id, items]) => {
    const costByCurrency = new Map();
    for (const item of items) if (item.cost != null) {
      const currency = item.cost.currency?.trim().toUpperCase() || 'unspecified';
      const sum = (costByCurrency.get(currency) || 0) + item.cost.amount;
      if (!Number.isFinite(sum)) throw new Error('cost sum exceeds numeric range');
      costByCurrency.set(currency, sum);
    }
    const costs = [...costByCurrency.entries()].sort(([a],[b])=>a.localeCompare(b));
    return ({
    id, events: items.length,
    completed: items.filter(item => item.status === 'completed').length,
    failed: items.filter(item => item.status === 'failed').length,
    duplicateTasks: items.length - new Set(items.map(item => item.task_id)).size,
    averageDurationMs: items.filter(item => Number.isFinite(item.duration_ms)).length
      ? items.filter(item => Number.isFinite(item.duration_ms)).reduce((mean, item, i) => mean + (item.duration_ms - mean) / (i + 1), 0)
      : null,
    cost: costs.length === 1 ? costs[0][1] : costs.length ? null : 0,
    currency: costs.length === 1 ? costs[0][0] : null, costs,
  }); }).map(item => ({ ...item, successRate: item.events ? item.completed / item.events : null,
    success: item.events ? item.completed / item.events : null, duplicates: item.duplicateTasks,
    avgDuration: item.averageDurationMs || 0 }));

  const daily = new Map();
  for (const event of known) {
    const day = new Date(event.date).toISOString().slice(0, 10);
    const point = daily.get(day) || { count: 0, completed: 0 };
    point.count++;
    if (event.status === 'completed') point.completed++;
    daily.set(day, point);
  }
  const series = [...daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, point]) => ({ date, rate: point.completed / point.count }));
  let forecast = { status: 'insufficient', estimate: null, range: null, bounds: null, text: 'برای پیش‌بینی روند، دست‌کم پنج بازهٔ زمانی معتبر لازم است.' };
  if (series.length >= 5) {
    const tail = series.slice(-5).map(item => item.rate);
    const mean = tail.reduce((sum, value) => sum + value, 0) / tail.length;
    const slope = tail.reduce((sum, value, index) => sum + (index - 2) * (value - mean), 0) / 10;
    const estimate = Math.max(0, Math.min(1, tail[4] + slope));
    const spread = Math.sqrt(tail.reduce((sum, value) => sum + (value - mean) ** 2, 0) / tail.length);
    const range = [Math.max(0, estimate - spread), Math.min(1, estimate + spread)];
    forecast = { status: 'heuristic', estimate, range, bounds: range,
      text: `برآورد سادهٔ بازهٔ بعدی: ${Math.round(estimate * 100)}٪ تکمیل؛ دامنهٔ نوسان مشاهدات ${Math.round(range[0] * 100)}٪ تا ${Math.round(range[1] * 100)}٪ است. این پیش‌بینی آماری ساده، نه پیش‌بینی مدل و نه تضمین آینده است.` };
  }
  return {
    contract: 'dr-soleimani-report/1.0', evidenceCount: rows.length, evidence_count: rows.length,
    validStatusCount: known.length, valid_status_count: known.length,
    successRate: known.length ? completed / known.length : null, success_rate: known.length ? completed / known.length : null,
    input_count: input.length, exact_retransmissions: repeats, conflicting_event_ids: conflicts,
    timestamp_inversions: inversions,
    open_status_count: open, observed_completion_rate: known.length + open ? completed / (known.length + open) : null,
    duplicateExecutions, duplicate_executions: duplicateExecutions,
    duplicateRate: known.length ? duplicateExecutions / known.length : null, duplicate_rate: known.length ? duplicateExecutions / known.length : null,
    unknownStatusCount: flags.filter(flag => flag === 'unknown_status').length,
    unknown_status: flags.filter(flag => flag === 'unknown_status').length,
    duplicateEventIdCount: flags.filter(flag => flag === 'duplicate_event_id').length,
    duplicate_event_ids: flags.filter(flag => flag === 'duplicate_event_id').length,
    missingPolicyCount: flags.filter(flag => flag === 'missing_policy_version').length,
    missing_policy: flags.filter(flag => flag === 'missing_policy_version').length,
    synthetic: rows.length > 0 && rows.every(event => event.synthetic === true), agents: byAgent,
    series: series.map(point => ({ ...point, value: point.rate })), forecast,
    method: 'Deterministic heuristic v1; unique nonconflicting terminal events determine success; open/unknown observations are separate; costs remain currency-specific; no LLM inference.',
  };
}
