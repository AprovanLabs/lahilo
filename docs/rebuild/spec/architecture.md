---
doc: 1
title: Architecture
summary: The parts of the rebuilt app and how data moves between them.
tags: [lahilo]
id: 5472e90a39
---

# Architecture

The app is a React single-page application over a TypeScript learning core. Books and dictionaries are static files. A small Node server is optional and exists only to gate AI calls.

::Embed{of="projects/lahilo/rebuild/spec/architecture.excalidraw"}

[Open the diagram](architecture.excalidraw).

## Parts

| Part | Where | Owns |
| --- | --- | --- |
| Screens | `src/screens`, `src/app` | Interface, routing, loading, speech and translation adapters |
| Core | `src/core` | Lookup, alignment, analysis, scheduling, quizzes, planning, state, AI contracts. No UI or network. |
| Content build | `scripts/build-content.mjs` | Compiles `content/` into JSON and per-book dictionaries |
| Dictionary build | `scripts/build_lexicon.py` | Compiles open datasets into `data/lexicon` |
| Server | `server/` | Static hosting, the AI gate, and a SQLite cache and spend ledger |

The stack is Node 24, pnpm 9, React 19, Vite, Vitest, Playwright, and Biome. The server uses only Node built-ins.

## Routes

Routes live in the URL hash so any static host works: `#/`, `#/book/:id`, `#/read/:id`, `#/check/:id/:chapter`, `#/review`, `#/words`, `#/progress`, `#/studio/:id`, `#/settings`, and `#/privacy`. Each route sets the page title. The privacy policy is also a static page at `/privacy`.

## Speed

- The main script is about 100 kB gzipped. Secondary screens load on demand.
- Opening a book fetches its text and a per-book dictionary of roughly 10 to 15 kB gzipped, so the first tap works at once. The full dictionary, about 350 kB for a pair, loads afterward and replaces it.
- Lookups, checks, and plans need no network.

## Fast path and deep path

| Task | On the device | With AI |
| --- | --- | --- |
| Meaning in context | Match senses against the aligned translation | Pick a sense and say why |
| Passage help | Hard words, expressions, grammar pattern | Plain-language explanation |
| Hint | Remove an option or show first letters | A contextual hint |
| Audit | Rule-based checks | Mistranslations and suitability |
| Lesson | Ranked key words and matching questions | Written comprehension questions |
| Plan | Rules over progress | Coaching summary |

The deep path runs only when asked. It covers built-in books, and an operator can also allow it for audits and lessons on imported text, with confirmation each time. Each result is labeled with its origin: "On this device", "Demo model", or "AI".

## Tests

Unit tests in `tests/` cover the core, the gate, the public site files, and an audit of every book in every direction. Browser tests in `e2e/` run 23 scenarios at desktop and phone sizes against the production build with the stand-in model. One of them checks [static hosting](platform/deployment.md#static-hosting) with no API.
