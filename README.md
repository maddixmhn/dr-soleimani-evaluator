# X-RAY

**Agent Performance & Resilience Observatory** · part of FARAN LAB

An independent evaluator for software agents and for whole projects. It reads what happened, gives a score with reasons, and shows where work waits.

**[Open X-RAY](https://x-ray-eval.vercel.app)** (admin / admin) · [Android app](https://github.com/maddixmhn/x-ray/releases/latest) · [فارسی](README.fa.md)

![The live view of the university: score, queues and staff to look into](docs/site-live.jpg)

## What is inside

| Part | What it does |
|---|---|
| **Testing hall** | Runs a set of cases against an agent and keeps the report of each run |
| **Projects** | Speed, load, failed runs, vulnerable packages and upkeep of any repository, with a method for every number |
| **Data lab** | Reads your own JSON or CSV and computes percentiles, waiting and service time |
| **Queue model** | Compares two capacity plans with formulas you can check |
| **FaranLMS live** | Evaluates the [university of 2,000 student agents](https://github.com/maddixmhn/faranlms) while it runs |
| **Evidence** | Pictures of real runs, the service map and the sources |

![The testing hall](docs/site-hall.jpg)

## Install

One command starts X-RAY and FaranLMS together. It fetches what is missing and offers Docker.

**Windows** (PowerShell)

```powershell
irm https://faranlms.vercel.app/install.ps1 | iex
```

**macOS and Linux**

```bash
curl -fsSL https://faranlms.vercel.app/install.sh | bash
```

**X-RAY alone, with Docker**

```bash
git clone https://github.com/maddixmhn/x-ray.git
cd x-ray
docker compose up -d --build --wait     # http://127.0.0.1:18001
```

## Measure a project

```bash
node measure/xray.mjs https://github.com/OWNER/PROJECT.git
```

Or start the workflow "Project measurements" under Actions and give it an address. The report opens on the page Projects.

## Your own events

An array of events, or an object with `contract` and `events`. Up to 50,000 events in a file.

```json
{
  "contract": "faran-event-schema/1.0",
  "synthetic": true,
  "events": [{
    "event_id": "evt-001",
    "occurred_at": "2026-11-22T09:45:00Z",
    "agent_id": "lab-agent",
    "task_id": "task-001",
    "status": "completed",
    "duration_ms": 3200,
    "policy_version": "mock-policy-v1"
  }]
}
```

`status` is `completed`, `failed`, `blocked` or `cancelled`. Do not put personal data or secrets in the file. When provided, the event-level `schema_version` must be `1.0`; legacy events without the field are allowed. The legacy event report excludes repeated transmissions and conflicting event IDs before filtering. Completion refers to valid closed events; open observations and source quality are reported separately. Costs are never summed across currencies. The Data Lab calculates exact percentiles of the accepted input records, not an assumed complete run.

For offline controlled experiments, see [synthetic paired-run contract](docs/controlled-run.md). The live overview is a heuristic snapshot and does not prove full request-cohort outcomes.

## Limits

- The built-in samples are made up, and the university is a simulation.
- The baseline of the performance report extends observed rates in a straight line. It is not a forecast.
- Exported files are not signed.
- A real decision about people needs an approved rubric, enough data and human review.
- The login admin / admin is for the demonstration and protects nothing.

## Development

```bash
npm ci
npm test                                 # unit tests
BASE=http://localhost:8001 node tests/site-browser.cjs 1300   # every page, both languages
npm run android:sync && cd android && bash gradlew assembleRelease
```

The sidebar, the login and the design are in `shell/`; a page of the site is a file with its content in `<main class="page">`.

## About

Course project for Computer Systems Performance Evaluation, presented to Dr Ali Soleimani by Mohammad Mehrani. [Method and limits](docs/evaluation-method.md) · [Article](https://x-ray-eval.vercel.app/docs/article.html) · [Security](SECURITY.md) · [MIT licence](LICENSE)
