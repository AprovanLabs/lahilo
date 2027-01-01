---
doc: 1
title: Data
summary: What the app stores, where, and how it moves between devices.
tags: [lahilo]
id: 3e41efce3a
---

# Data

## Reader data

All reader data is one JSON document in the browser's `localStorage` under `lahilo.v1`. There are no accounts and no analytics. Imported text leaves the device only through export or through the opt-in, confirmed [AI path](ai.md#imported-text).

| Field | Contents |
| --- | --- |
| `settings` | Languages, level, goal, display, recall, voice, and theme preferences |
| `words` | Saved words keyed `es-en:lemma`, with context and schedule |
| `progress` | Per language and book: position, finished chapters, lookups, words read, score |
| `shelf` | Book ids |
| `imports` | Imported books |
| `lessons` | Approved lesson overrides for built-in books |
| `days` | Daily totals |
| `history` | The latest 2,000 review grades |

Access goes through one `Storage` interface with `load`, `save`, and `clear` in `src/core/state.ts`, which is where an account-backed store would attach. Open tabs stay in sync. If storage fills up, a banner warns the reader. If storage is blocked entirely, progress lasts only for the session.

## Moving data

- **Backup.** Settings exports and restores the whole document as JSON. Restored data is validated field by field. Unknown settings fall back to defaults, and numbers are kept within range.
- **CSV.** Words export with meaning, language, strength, sentence, translation, and book. Cells that could run as spreadsheet formulas are escaped.
- **Reading packs.** `{ format: "lahilo-pack", version: 1, book }` carries one book, its lesson, and an optional assignment.
- **Erase.** Removes everything after confirmation, including an AI access code saved for the session.

## Built-in content

`/content/index.json` lists books, `/content/<id>.json` holds one book, and `/content/<id>.<lang>.lex.json` holds its dictionary. Full dictionaries are `/lexicon/<lang>.json` and `/lexicon/<from>-<to>.json`. Shapes are in `src/core/types.ts` and `src/core/lexicon.ts`.

## Server data

Only live AI mode writes to disk. The SQLite file at `LAHILO_DB` has a `cache` table of answers and a `usage` table of day, model, task, and cost. Answers about imported text are not cached. Client addresses for rate limiting stay in memory.

## Privacy policy

The policy is one static page, `public/privacy.html`, served at `/privacy` so it can be read without JavaScript. The app shows the same text at `#/privacy`, linked from onboarding, the bottom of the library, and Settings. It opens before onboarding too.

It covers on-device storage, hosting requests, speech and translation, optional AI assistance, children, and how to get in touch. The `#delete-account` section explains how to erase data on the device and how to ask for an account from the legacy app to be deleted.

The contact address appears once, in the Contact section of that file. `help@aprovan.com` is provisional until confirmed. Update the policy, and its date, whenever data handling changes, including if a native app adds its own data collection.
