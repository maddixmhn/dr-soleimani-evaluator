import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../core.mjs';

function event(overrides = {}) {
  return { event_id: 'evt', occurred_at: '2026-11-01T10:00:00Z', agent_id: 'agent-a', task_id: 'task-a', status: 'completed', policy_version: 'p1', duration_ms: 100, cost: { currency: 'USD', amount: 0 }, synthetic: true, ...overrides };
}

test('calculates system and per-agent completion from known statuses', () => {
  const result = analyze([event(), event({ event_id: 'evt-2', task_id: 'task-b', status: 'failed' })]);
  assert.equal(result.successRate, 0.5);
  assert.equal(result.agents[0].successRate, 0.5);
  assert.equal(result.forecast.status, 'insufficient');
});

test('unknown statuses are reported and do not count as success', () => {
  const result = analyze([event(), event({ event_id: 'evt-2', task_id: 'task-b', status: 'mystery' })]);
  assert.equal(result.unknownStatusCount, 1);
  assert.equal(result.validStatusCount, 1);
  assert.equal(result.successRate, 1);
});

test('duplicate event IDs and repeated tasks are reported separately', () => {
  const result = analyze([event(), event({ occurred_at: '2026-11-02T10:00:00Z' })]);
  assert.equal(result.duplicateEventIdCount, 1);
  assert.deepEqual(result.conflicting_event_ids, ['evt']);
  assert.equal(result.evidenceCount, 0);
  assert.equal(result.duplicateExecutions, 0);
  assert.equal(result.agents.length, 0);
  const retries = analyze([event(), event({event_id:'evt-retry',occurred_at:'2026-11-02T10:00:00Z'})]);
  assert.equal(retries.duplicateExecutions, 1);
  assert.equal(retries.agents[0].duplicateTasks, 1);
});

test('forecast appears only after five separate daily evidence points', () => {
  const short = analyze([0, 1, 2, 3].map(day => event({ event_id: `e${day}`, task_id: `t${day}`, occurred_at: `2026-11-0${day + 1}T10:00:00Z` })));
  const enough = analyze([0, 1, 2, 3, 4].map(day => event({ event_id: `e${day}`, task_id: `t${day}`, status: day === 3 ? 'failed' : 'completed', occurred_at: `2026-11-0${day + 1}T10:00:00Z` })));
  assert.equal(short.forecast.status, 'insufficient');
  assert.equal(enough.forecast.status, 'heuristic');
  assert.ok(enough.forecast.range[0] <= enough.forecast.estimate);
  assert.ok(enough.forecast.estimate <= enough.forecast.range[1]);
});

test('rejects missing contract fields and invalid timestamps', () => {
  assert.throws(() => analyze([event({ agent_id: '' })]), /missing: agent_id/);
  assert.throws(() => analyze([event({ occurred_at: 'invalid' })]), /invalid occurred_at/);
});

test('duplicate retransmissions are not extra successes or costs and currencies remain separate', () => {
  const first = event({cost:{currency:'USD',amount:3}});
  const second = event({event_id:'failed',task_id:'t2',status:'failed',cost:{currency:'EUR',amount:8}});
  const repeat = Object.fromEntries(Object.entries(first).reverse());
  const result = analyze([first, repeat, second]);
  assert.equal(result.successRate,.5);
  assert.equal(result.evidenceCount,2);
  assert.equal(result.exact_retransmissions,1);
  assert.equal(result.agents[0].cost,null);
  assert.deepEqual(result.agents[0].costs,[['EUR',8],['USD',3]]);
});

test('order is diagnosed and deterministic, open observations remain outside closed denominator', () => {
  const early = event({event_id:'early',occurred_at:'2026-11-01T10:00:00Z'});
  const later = event({event_id:'later',occurred_at:'2026-11-02T10:00:00Z',task_id:'t2',status:'failed'});
  const pending = event({event_id:'open',task_id:'t3',status:'waiting'});
  const result = analyze([later,early,pending]);
  assert.equal(result.timestamp_inversions,1);
  assert.equal(result.successRate,.5);
  assert.equal(result.observed_completion_rate,1/3);
  assert.equal(result.open_status_count,1);
  assert.equal(result.series[0].date,'2026-11-01');
});

test('reject impossible dates, malformed identifiers, negative durations and invalid costs', () => {
  for (const overrides of [{ occurred_at:'2026-02-30T00:00:00Z' },{ occurred_at:'2026-01-01T24:00:00Z' },
    { event_id: 7 },{ duration_ms:-5 },{ duration_ms:'9' },{ cost:{currency:'USD',amount:-1} },{ cost:{amount:'2'} },{schema_version:'unsupported'}])
    assert.throws(()=>analyze([event(overrides)]));
});
