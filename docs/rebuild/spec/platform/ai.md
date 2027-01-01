---
doc: 1
title: AI assistance
summary: How optional AI calls are gated, limited, and kept to public text.
tags: [lahilo]
id: a24ee942be
---

# AI assistance

AI is off by default, and the app is complete without it. `LAHILO_AI` selects the mode.

| Mode | Behavior |
| --- | --- |
| `off` | AI controls are hidden. |
| `fake` | A deterministic local stand-in answers. Nothing leaves the server. Used for development and tests. |
| `live` | Calls OpenRouter. Stays off unless all four guards below are set. |

## Guards for live mode

- `OPENROUTER_API_KEY`
- `LAHILO_AI_CODE`, a shared access code of at least 12 characters. Readers enter it in Settings, and it lasts for the browser session.
- `LAHILO_AI_DAILY_LIMIT`, the number of model calls per UTC day.
- `LAHILO_AI_BUDGET_USD`, a total spend cap for the life of the database.

`LAHILO_AI_MODEL` defaults to `google/gemini-2.5-flash`, and `LAHILO_AI_HOURLY_PER_CLIENT` to 20.

## Request handling

1. Check the access code.
2. In live mode, rebuild the input from built-in library text. The client only points at a book, a passage, and a word. Coaching requests keep the level and numeric totals. Imported or typed text is refused.
3. Return a cached answer, or join an identical request in flight.
4. Enforce the hourly, daily, and budget limits. Each call reserves one cent before it starts and records the reported cost afterward.
5. Validate and trim the output. Unusable output is an error, and the client keeps its local answer.

Tasks are `explain`, `sense`, `hint`, `audit`, `lesson`, and `plan`, defined with their prompts in `src/core/ai.ts`. Output is capped between 100 and 1,200 tokens, and calls time out after 30 seconds.

## Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Liveness |
| `GET /api/ai/status` | Mode, whether a code is needed, calls remaining |
| `POST /api/ai` | Run one task; the code goes in `x-lahilo-code` |

Errors are 400 for invalid input, 401 for a bad code, 403 for text outside the library, 413 over 200 kB, 429 at a limit, 502 for model failure, and 503 when off.

## Limits of the design

The budget holds only while the SQLite file persists, and one call that costs more than its one-cent reserve can overshoot slightly. A spending limit on the provider key is a sensible backstop. Hourly limits are kept in memory per process. The live path has been tested only with stubs.

Source: `server/gate.ts`, `server/models.ts`, `server/app.ts`.
