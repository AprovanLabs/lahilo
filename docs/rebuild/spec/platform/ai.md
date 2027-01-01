---
doc: 1
title: AI assistance
summary: How optional AI calls are gated, limited, and what text they may carry.
tags: [lahilo]
id: a24ee942be
---

# AI assistance

AI is off by default, and the app is complete without it. `LAHILO_AI` selects the mode.

| Mode | Behavior |
| --- | --- |
| `off` | AI controls are hidden. |
| `fake` | A deterministic local stand-in answers under the same text rules as live mode. Nothing leaves the server. Used for development and tests. |
| `live` | Calls OpenRouter. Stays off unless all four guards below are set. |

## Guards for live mode

- `OPENROUTER_API_KEY`
- `LAHILO_AI_CODE`, a shared access code of at least 12 characters. Readers enter it in Settings, and it lasts for the browser session.
- `LAHILO_AI_DAILY_LIMIT`, the number of model calls per UTC day.
- `LAHILO_AI_BUDGET_USD`, a total spend cap for the life of the database.

`LAHILO_AI_MODEL` defaults to `google/gemini-2.5-flash`, and `LAHILO_AI_HOURLY_PER_CLIENT` to 20.

## Request handling

1. Check the access code.
2. Rebuild the input from built-in library text. The client only points at a book, a passage, and a word. Coaching requests keep the level and numeric totals. Imported or typed text is refused, apart from the opt-in path below.
3. Return a cached answer, or join an identical request in flight.
4. Enforce the hourly, daily, and budget limits. Each call reserves one cent before it starts and records the reported cost afterward.
5. Validate and trim the output. Unusable output is an error, and the client keeps its local answer.

Tasks are `explain`, `sense`, `hint`, `audit`, `lesson`, and `plan`, defined with their prompts in `src/core/ai.ts`. Output is capped between 100 and 1,200 tokens, and calls time out after 30 seconds.

## Imported text

`LAHILO_AI_IMPORTS=on` lets Studio send imported text for the `audit` and `lesson` tasks. It is off by default in every mode and has no effect while AI itself is off.

- **Same gates.** Requests need the same access code and count against the same hourly, daily, and budget limits.
- **Confirmation every time.** Before each request, Studio tells the author that the text goes to an AI provider and may be logged, and has them confirm that they have the right to send it. The server accepts imported text only when that request carries `consent: true`.
- **Size limits.** At most 8,000 characters per language. An audit also takes at most 80 passages of up to 1,500 characters each. Studio sends the leading passages that fit and says so in the confirmation. The server rejects anything larger.
- **Minimal data.** Only the text, its translation, the languages, and the level are sent. The title, author, and assignment stay on the device.
- **No server copy.** Answers can quote the text, so they are not cached. The ledger records only the task type and cost.

Explanations, sense choices, and hints remain limited to built-in books, and the on-device tools remain the default in Studio.

### Before enabling it live

1. Get the owner's approval.
2. Give Lahilo its own API key with a spending cap and available credit.
3. Check that key's prompt-logging setup, and update the confirmation wording and the [privacy policy](data.md#privacy-policy) if needed so they match what actually happens.

## Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Liveness |
| `GET /api/ai/status` | Mode, whether a code is needed, calls remaining, whether imported text is allowed |
| `POST /api/ai` | Run one task; the code goes in `x-lahilo-code` |

Errors are 400 for invalid input, 401 for a bad code, 403 for text outside the library, 413 for oversized imported text or a body over 200 kB, 429 at a limit, 502 for model failure, and 503 when off.

## Limits of the design

The budget holds only while the SQLite file persists, and one call that costs more than its one-cent reserve can overshoot slightly. A spending limit on the provider key is a sensible backstop. Hourly limits are kept in memory per process. The live path has been tested only with stubs.

Source: `server/gate.ts`, `server/models.ts`, `server/app.ts`.
