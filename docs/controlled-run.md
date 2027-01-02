# X-RAY controlled synthetic experiment contract

This is intentionally separate from the live overview and ordinary file imports. It does not fetch a university, call a model, accept real student records, or authenticate a producer. The validator checks the completeness **claimed by the supplied synthetic fixture**. A live overview, rolling percentile or a truncated event buffer does not establish a causal comparison. Current producer outputs without stable original request IDs, a complete request manifest, and matched exogenous draws cannot satisfy this contract.

Pure module: `lab/controlled-run.mjs` exports `evaluateControlledRun(run)` and `compareControlledRuns(baseline, alternative)`. Use from Node.js or import locally. Fixture examples/tests: `tests/measurement-integrity.test.mjs`.

## Input schema `x-ray-controlled-run/1`

- `synthetic: true`; no personally identifying information.
- `manifest.complete: true`; unique `run_id` and `policy_id`, common `scenario_id`, nonnegative integer `seed`.
- `start_ms` and `cutoff_ms`: shared observation clock. Both runs use the same interval.
- `request_count` and `event_count` match supplied array lengths exactly, at most 50,000 each.
- `manifest.requests`: original request cohort, including those with no attempt. Each record has stable `request_id`, `arrived_at_ms`, `sla_ms`, and exogenous `service_draws_ms` and `outcome_draws` arrays with aligned retry positions. Both runs must carry the same actual arrays; equal RNG seeds alone do not suffice.
- `events`: chronological terminal attempts, each having `event_id`, original `request_id`, consecutive `attempt_no`, `status` (`completed`, `failed`, `blocked`, `cancelled`), `ended_at_ms`, `wait_ms`, `duration_ms`, `service_draw_ms`, and `outcome_draw`. Event ID uniqueness is scoped to a run. The per-attempt draws must match their request fixture. Duplicate IDs, missing cohort entries, inverted timestamps, attempts after completion, differing workloads or mismatched draws fail closed.

Tiny synthetic input:
```json
{
  "schema": "x-ray-controlled-run/1",
  "synthetic": true,
  "manifest": {
    "complete": true, "run_id": "fixture-a", "policy_id": "fifo",
    "scenario_id": "example-queue", "seed": 42,
    "start_ms": 0, "cutoff_ms": 1000, "request_count": 2, "event_count": 1,
    "requests": [
      {"request_id": "r1", "arrived_at_ms": 0, "sla_ms": 200, "service_draws_ms": [10], "outcome_draws": [0.1]},
      {"request_id": "r2", "arrived_at_ms": 5, "sla_ms": 200, "service_draws_ms": [20], "outcome_draws": [0.2]}
    ]
  },
  "events": [
    {"event_id": "e1", "request_id": "r1", "attempt_no": 1, "status": "completed",
      "ended_at_ms": 30, "wait_ms": 20, "duration_ms": 10, "service_draw_ms": 10, "outcome_draw": 0.1}
  ]
}
```

## Interpretation

The primary outcome is `notOnTimeByCutoff = late + unresolved` per **original offered request**, not per retry or successful event. A successful request completes by its original arrival + SLA. Requests without a successful completion at cutoff are unresolved, including failed attempts; report those with a terminal unsuccessful attempt separately from those with no terminal attempt. This deliberately avoids asserting that an unresolved request would never complete later.

Report nearest-rank P95 of terminal-attempt wait and duration over supplied complete synthetic event arrays, and completed-request latency P95 separately. The latter excludes unresolved requests and must always be read with the unresolved count. No estimate from a recent buffer or completed subset is a full cohort percentile. Pairwise differences are descriptive results over matching declared controls, not proof of causal isolation in external code. The investigator still needs independently verified producer logic, data provenance, and repeated controlled experiments.
