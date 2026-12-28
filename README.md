# Sievert

**Sievert** — an independent evaluator for agentic systems. Course project for Dr Soleimani’s *Evaluation of Computer Systems*. It measures the [Faran](https://github.com/maddixmhn/faran) agentic university: its agents, events and performance.

[فارسی](README.fa.md) · [Live demo](https://sievert-eval.vercel.app) · [Presentation](https://sievert-eval.vercel.app/docs/presentation.html) · [Article, PDF](https://sievert-eval.vercel.app/docs/evaluation-article.pdf) · [Android app](https://github.com/maddixmhn/sievert/releases)

A Persian web dashboard that reads a file of agent events from the [Faran](https://github.com/maddixmhn/faran) virtual university and measures how the agents did. It is a course project. Everything is computed in the browser: no event leaves the device, and no language model is used.


## Live room

![Sievert's live room](docs/room-live.png)

[Open the room](https://sievert-eval.vercel.app/room/room.html): a live score, bottlenecks and staff to look into. It connects to a campus by API or MCP, on this computer, over Cloudflare or over Tailscale, and it can only read. In tests on 30 simulated universities it found 177 of 180 planted weak staff by week 8 and wrongly named one person.

## What it measures

- Completion rate from known states. An unknown state is never counted as success.
- Repeated tasks and repeated event ids
- Events without a `policy_version`
- Runs, failures, repeats, time and recorded cost for each agent
- A daily trend, with a simple linear baseline when there are at least five days

You can filter by date, agent, state and id, and export JSON, CSV or a printed page.

## Limits

- The baseline extends five observed rates in a straight line. It is not a forecast, and its range is not a confidence interval.
- The built-in sample is made up. The live Paperclip feed had no runs when this was written, so there are no real performance results.
- Export files are not signed, and their origin is not verified.
- A real teaching or operations decision needs an approved rubric, enough data and human review.

## Run it

```bash
python -m http.server 8001       # then open http://localhost:8001
```

or with Docker:

```bash
docker compose up -d --build --wait
```

Press the sample data button, or load a JSON file. The Docker guide is [in Persian](docs/QUICKSTART-FA.md).

## Input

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

`status` is `completed`, `failed`, `blocked` or `cancelled`. Do not put personal data or secrets in the file.

## Android

The signed APK and its SHA-256 are in [Releases](https://github.com/maddixmhn/sievert/releases). It needs Android 7.0 or newer. To build an unsigned one you need Node.js 22, JDK 21 and Android SDK 36:

```bash
npm ci
npm run android:sync
cd android
bash gradlew assembleRelease
```

## Course details

Computer systems performance evaluation, presented to Dr Ali Soleimani. Student: Mohammad Mehrani. [Method and limits](docs/evaluation-method.md) · [Article](docs/ARTICLE.md)

## Licence

[MIT](LICENSE)
