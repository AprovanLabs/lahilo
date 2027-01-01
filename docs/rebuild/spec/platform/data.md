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

- **Backup.** Settings exports and restores the whole document as JSON. Restored data is validated field by field.
- **CSV.** Words export with meaning, language, strength, sentence, translation, and book. Cells that could run as spreadsheet formulas are escaped.
- **Reading packs.** `{ format: "lahilo-pack", version: 1, book }` carries one book, its lesson, and an optional assignment.
- **Erase.** Removes everything after confirmation.

## Built-in content

`/content/index.json` lists books, `/content/<id>.json` holds one book, and `/content/<id>.<lang>.lex.json` holds its dictionary. Full dictionaries are `/lexicon/<lang>.json` and `/lexicon/<from>-<to>.json`. Shapes are in `src/core/types.ts` and `src/core/lexicon.ts`.

## Server data

Only live AI mode writes to disk. The SQLite file at `LAHILO_DB` has a `cache` table of answers and a `usage` table of day, model, task, and cost. Answers about imported text are not cached. Client addresses for rate limiting stay in memory.
