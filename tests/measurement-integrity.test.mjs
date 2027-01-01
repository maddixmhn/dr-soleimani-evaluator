import test from 'node:test';
import assert from 'node:assert/strict';
import { distribution, evaluateRecords, prepareDataset, suggestMapping } from '../lab/metrics.mjs';
import { score, tail, check } from '../room/evaluate.mjs';
import { evaluateControlledRun, compareControlledRuns } from '../lab/controlled-run.mjs';

test('full imported nearest-rank P95 is exact; record scope and unfinished count are distinct',()=>{
  const rows = Array.from({length:500},(_,i)=>({event_id:'a'+i,status:'completed',duration_ms:i<100?1000:10}));
  // A recent 300-record window would misleadingly report 10.
  assert.equal(distribution(rows.slice(-300).map(x=>x.duration_ms)).p95,10);
  const data=prepareDataset({rows:[...rows,{event_id:'pending',status:'running',duration_ms:99999}]});
  const result=evaluateRecords(data.rows,suggestMapping(data.columns));
  assert.equal(result.summary.closedDuration.p95,1000);
  assert.equal(result.summary.closedDuration.n,500);
  assert.equal(result.summary.open,1);
  assert.equal(result.summary.completionRate,1);
  assert.equal(result.summary.observedCompletionRate,500/501);
  assert.match(result.measurementScope,/completeness unverified/);
});

test('live closed-work score exposes unfinished attempt counters and rejects inconsistent totals',()=>{
  const view={total:{asked:200,ended:100,failed:0,late:0},desks:[],staff:10,mood:1};
  const result=score(view);
  assert.equal(result.value,100);
  assert.equal(result.coverage.finishedShare,.5);
  assert.equal(result.coverage.outstanding,100);
  assert.equal(score({...view,total:{asked:50,ended:100,failed:0,late:0}}).value,null);
  assert.equal(score({...view,total:{...view.total,failed:110}}).value,null);
});

test('boundary probability and wrong diagnosis category are counted correctly',()=>{
  assert.equal(tail(10,10,1),1);
  assert.equal(tail(1,10,0),0);
  assert.equal(tail(11,10,1),0);
  assert.throws(()=>tail(1,5,2),RangeError);
  const c=check([{id:'a',how:'slow'}],[{id:'a',how:'slips'}]);
  assert.equal(c.found,0);assert.equal(c.wrong,1);assert.equal(c.missed.length,1);
});

// Explicit hand-authored synthetic cohort and draws, not captured FaranLMS evidence.
const controlled=(policy,events)=>({schema:'x-ray-controlled-run/1',synthetic:true,manifest:{
  complete:true, run_id:'synthetic-'+policy,policy_id:policy,scenario_id:'fixture-queue',seed:42,start_ms:0,cutoff_ms:1000,event_count:events.length,request_count:3,
  requests:[{request_id:'r1',arrived_at_ms:0,sla_ms:200,service_draws_ms:[10,15],outcome_draws:[.1,.3]},
    {request_id:'r2',arrived_at_ms:10,sla_ms:100,service_draws_ms:[20],outcome_draws:[.1]},
    {request_id:'r3',arrived_at_ms:50,sla_ms:100,service_draws_ms:[30],outcome_draws:[.1]}]
},events});
const attempt=(event_id,request_id,attempt_no,status,ended_at_ms,wait_ms,duration_ms,service_draw_ms)=>({event_id,request_id,attempt_no,status,ended_at_ms,wait_ms,duration_ms,service_draw_ms,outcome_draw:attempt_no===2?.3:.1});
test('controlled pairing keeps unresolved and retry attempts in original request denominator',()=>{
  const a=controlled('fifo',[attempt('a1','r1',1,'failed',100,90,10,10),attempt('a2','r2',1,'completed',150,120,20,20),attempt('a3','r1',2,'completed',180,65,15,15)]);
  const b=controlled('priority',[attempt('b1','r2',1,'completed',60,30,20,20),attempt('b2','r1',1,'completed',120,110,10,10)]);
  const r=compareControlledRuns(a,b);
  assert.equal(r.baseline.requested,3);assert.equal(r.baseline.terminalAttempts,3);
  assert.equal(r.baseline.failedAttempts,1);assert.equal(r.baseline.late,1);assert.equal(r.baseline.unresolved,1);
  assert.equal(r.delta.notOnTimeByCutoff,-1);assert.equal(r.alternative.onTimeShare,2/3);
  assert.equal(r.alternative.noTerminalAttempt,1);
  assert.equal(r.baseline.wait.p95,120);assert.equal(r.baseline.completedLatency.p95,180);
});

test('controlled fixture refuses partial events, duplicate/order errors and unmatched workload draws',()=>{
  const a=controlled('fifo',[attempt('x','r1',1,'completed',10,0,10,10)]);
  const b=controlled('priority',[attempt('y','r1',1,'completed',10,0,10,10)]);
  assert.throws(()=>evaluateControlledRun({...a,events:[]}),/truncated/);
  assert.throws(()=>evaluateControlledRun(controlled('x',[a.events[0],a.events[0]])),/duplicate/);
  assert.throws(()=>evaluateControlledRun(controlled('x',[attempt('late','r1',1,'completed',300,0,10,10),attempt('early','r2',1,'completed',50,0,20,20)])),/out-of-order/);
  b.manifest.requests[2].service_draws_ms=[40];
  assert.throws(()=>compareControlledRuns(a,b),/same seed alone/);
  assert.throws(()=>evaluateControlledRun({schema:'university/v1',source:'simulation',events:[]}),/manifest/);
});
