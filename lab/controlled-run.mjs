/**
 * Offline research fixture contract. No API calls, model calls, or real
 * participants. A university/v1 overview or a truncated event list cannot
 * establish the result of a controlled paired experiment.
 */
import { distribution } from './metrics.mjs';
const CONTRACT = 'x-ray-controlled-run/1';
const LIMIT = 50_000;
const integer = x => Number.isSafeInteger(x) && x >= 0;
const text = x => typeof x === 'string' && Boolean(x.trim());
const terminal = new Set(['completed','failed','blocked','cancelled']);
const fail = why => { throw new Error('Controlled fixture: ' + why); };

function controls(manifest) {
  const {request_count, requests, start_ms, cutoff_ms} = manifest;
  if (!Array.isArray(requests) || !integer(request_count) || request_count !== requests.length || request_count === 0 || request_count > LIMIT)
    fail('request cohort is missing, incomplete or oversized');
  const map = new Map();
  for (const row of requests) {
    if (!row || !text(row.request_id) || map.has(row.request_id) || !integer(row.arrived_at_ms) ||
      row.arrived_at_ms < start_ms || row.arrived_at_ms > cutoff_ms || !integer(row.sla_ms) ||
      !Array.isArray(row.service_draws_ms) || !row.service_draws_ms.length || row.service_draws_ms.length > 100 ||
      !row.service_draws_ms.every(integer) || !Array.isArray(row.outcome_draws) ||
      row.outcome_draws.length !== row.service_draws_ms.length || !row.outcome_draws.every(x => Number.isFinite(x) && x >= 0 && x < 1)) fail('invalid or duplicate request fixture');
    // Service draws are exogenous fixture inputs, not claimed measured durations.
    map.set(row.request_id, { request_id:row.request_id, arrived_at_ms:row.arrived_at_ms, sla_ms:row.sla_ms,
      service_draws_ms:[...row.service_draws_ms], outcome_draws:[...row.outcome_draws] });
  }
  return map;
}

export function evaluateControlledRun(run) {
  if (!run || run.schema !== CONTRACT || run.synthetic !== true || !run.manifest || !Array.isArray(run.events))
    fail('a complete, explicitly synthetic manifest and event array are required');
  const m=run.manifest;
  if (!text(m.run_id) || !text(m.policy_id) || !text(m.scenario_id) || m.complete !== true ||
      !integer(m.start_ms) || !integer(m.cutoff_ms) || m.start_ms >= m.cutoff_ms ||
      !integer(m.seed) || !integer(m.event_count) || m.event_count !== run.events.length || m.event_count > LIMIT)
    fail('invalid manifest or truncated events');
  const cohort=controls(m), outcomes=new Map([...cohort.keys()].map(id=>[id,[]]));
  const seen=new Set(), waits=[], durations=[];
  let previous=m.start_ms, failedAttempts=0;
  for (const e of run.events) {
    if (!e || !text(e.event_id) || seen.has(e.event_id) || !cohort.has(e.request_id) ||
        !integer(e.ended_at_ms) || e.ended_at_ms < previous || e.ended_at_ms > m.cutoff_ms ||
        !terminal.has(e.status) || !integer(e.attempt_no) || e.attempt_no === 0 ||
        !integer(e.wait_ms) || !integer(e.duration_ms) || !integer(e.service_draw_ms))
      fail('invalid, duplicate or out-of-order terminal attempt');
    seen.add(e.event_id);previous=e.ended_at_ms;
    const row=cohort.get(e.request_id), attempts=outcomes.get(e.request_id);
    if (e.ended_at_ms < row.arrived_at_ms || e.attempt_no !== attempts.length+1 ||
        e.service_draw_ms !== row.service_draws_ms[e.attempt_no-1] || e.outcome_draw !== row.outcome_draws[e.attempt_no-1] ||
        e.wait_ms + e.duration_ms > e.ended_at_ms - row.arrived_at_ms ||
        attempts.some(a=>a.status==='completed'))
      fail('attempt order or exogenous service draw does not match request fixture');
    attempts.push(e);waits.push(e.wait_ms);durations.push(e.duration_ms);
    if(e.status !== 'completed') failedAttempts++;
  }
  let onTime=0, late=0, unresolved=0, unsuccessfulWithAttempt=0, noTerminalAttempt=0;
  const completedLatency=[];
  for (const [id,attempts] of outcomes) {
    const request=cohort.get(id), done=attempts.at(-1);
    if(done?.status==='completed') {
      const latency=done.ended_at_ms-request.arrived_at_ms;
      completedLatency.push(latency);
      if(latency<=request.sla_ms) onTime++;else late++;
    } else {unresolved++;if(done)unsuccessfulWithAttempt++;else noTerminalAttempt++;}
  }
  return {
    schema:'x-ray-controlled-report/1', synthetic:true, scope:'validated self-declared complete synthetic fixture; not independently authenticated producer evidence',
    run_id:m.run_id, policy_id:m.policy_id, requested:cohort.size, terminalAttempts:run.events.length, failedAttempts,
    onTime, late, unresolved, unsuccessfulWithAttempt, noTerminalAttempt,
    notOnTimeByCutoff:late+unresolved, onTimeShare:onTime/cohort.size,
    wait:distribution(waits), duration:distribution(durations), completedLatency:distribution(completedLatency),
  };
}

export function compareControlledRuns(baseline, alternative) {
  const a=evaluateControlledRun(baseline), b=evaluateControlledRun(alternative);
  const am=baseline.manifest,bm=alternative.manifest;
  if(am.run_id===bm.run_id || am.policy_id===bm.policy_id ||
    am.scenario_id!==bm.scenario_id || am.seed!==bm.seed || am.start_ms!==bm.start_ms || am.cutoff_ms!==bm.cutoff_ms)
    fail('runs must be distinct policies over the same scenario, seed and observation window');
  const ordered=m=>[...controls(m).values()].sort((x,y)=>x.request_id<y.request_id?-1:x.request_id>y.request_id?1:0);
  if(JSON.stringify(ordered(am))!==JSON.stringify(ordered(bm)))
    fail('request arrivals, deadlines or exogenous service/outcome draws differ; same seed alone is insufficient');
  return {schema:'x-ray-controlled-pair/1',synthetic:true,baseline:a,alternative:b,
    delta:{notOnTimeByCutoff:b.notOnTimeByCutoff-a.notOnTimeByCutoff,
      onTimeShare:b.onTimeShare-a.onTimeShare, unresolved:b.unresolved-a.unresolved,
      completedLatencyP95:a.completedLatency.p95===null||b.completedLatency.p95===null?null:b.completedLatency.p95-a.completedLatency.p95},
    limits:'Full accepted synthetic cohort is the denominator; successful latency is censored by completion. Pair validates supplied controls, not causal isolation of an external producer.' };
}
