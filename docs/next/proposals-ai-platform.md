---
title: Lahilo next — AI platform proposals
summary: On-device vs cloud, vocab pipelines, System 1/2 routing, spec deltas,
  and ranked recommendations.
tags: [ lahilo, architecture, proposal ]
links:
  - projects/lahilo/next/investigation-brief.md
  - projects/lahilo/spec/platform/translation.md
  - projects/lahilo/spec/features/reader.md
  - projects/lahilo/spec/features/vocabulary.md
id: e4f123d5de
---

# Lahilo next — AI platform proposals

This document answers the investigation brief’s **AI and platform** questions for next-generation Lahilo. It assumes the pedagogy anchor unchanged: **read in context, dictionary first, human-aligned translation as scaffold, effortful recall**. Proposals are **additive lanes** with **no-LLM defaults**.

**Baseline today** ([translation](../spec/platform/translation.md)): bundled Wiktionary pickles (~50–60k lines per pair), spaCy lemmatization, no runtime machine translation; chapter alignment via glossary cosine similarity at import; definitions are context-blind.

---

## Executive recommendation (ranked)

| Rank | Choice | Why | Depends on |
| --- | --- | --- | --- |
| 1 | **Tiered lookup plane** — exact → lemma → (optional) sense pick → escalation | Preserves sub-200ms tap UX; cost only on ambiguity | Lemma index in import; session sense cache |
| 2 | **Import-time alignment enrichment** — sentence/paragraph spans precomputed, not per page turn | Side-by-side concepts without runtime MT | Content import QA, storage in `excerpt.txt` or sidecar |
| 3 | **System 1 vocab probes** — cloze/recall from book text + encounter heuristics, no LLM | Tests “knows word” without flashcard app | Saved-word model + aligned spans |
| 4 | **OS TTS for words** + **cached cloud TTS for phrases** (import/ops) | Good enough pronunciation; predictable cost | Optional phrase list at import |
| 5 | **Cloud LLM only** for sense disambiguation (multi-gloss) and operator alignment assist | Measurable quality lift over dictionary+lemma | Feature flags, per-user budgets |

**Revisit rank 1–2** if product commits to **runtime phrase translation** or **cross-book vocabulary** before import pipeline catches up.

---

## 1. Placement: on-device vs cloud

### 1.1 Dictionary lookup

| Criterion | On-device / edge | Cloud (API) |
| --- | --- | --- |
| Reader tap latency | Excellent if dictionary shard loaded (WASM/SQLite) | +50–300ms RTT; mitigated by regional API + warm connection |
| Privacy | Lookup strings stay local | Word + pair logged unless policy forbids |
| Offline | Possible with shipped or downloaded pair pack | Fails without network |
| Data freshness | App release or sync pack | Server pickle swap |
| Size | ~5–15 MB compressed per pair (order of legacy pickles + index) | Minimal client |

**Option A — Server authoritative (legacy-shaped)**  
Client sends normalized token; API returns definition list. Client caches last *N* lemmas in memory/IndexedDB.

**Option B — Hybrid shard (recommended)**  
Ship or lazy-download a **read-only lemma index** for the active `fromLang→toLang`. Client serves exact+lemma hits locally; **only ambiguous or missing** tokens call `GET /definitions/{word}?context=…` for sense ranking or enrichment.

```
Reader tap
    │
    ▼
┌─────────────────┐     miss / ambiguous
│ Local lemma hit │────────────────────────► Cloud sense rank (optional)
└─────────────────┘
    │ hit
    ▼
 Definition card (System 1)
```

**Reader fit**: Single-word tap must stay System 1. Phrase entries in Wiktionary remain secondary until UI supports multi-token selection ([vocabulary](../spec/features/vocabulary.md) gap).

### 1.2 Translation (passage / chapter)

| Criterion | Pre-aligned human text | On-device MT (small NMT) | Cloud MT / LLM |
| --- | --- | --- | --- |
| Quality for literature | Best for shipped books | Weak on style/idiom | Good; variable |
| Cost at scale | Fixed at import | Device CPU; no marginal $ | $ per character |
| Latency | Read from storage | Hundreds ms per sentence | 0.5–3s per call |
| Offline | Yes | Yes if model bundled | No |

**Recommendation**: Keep **chapter translation = imported mapping + stored text** (current claim-compatible). Add **optional sentence-level spans** as import output for side-by-side UI—not live MT.

Use **cloud MT only** for: (a) operator preview during import, (b) **escalation** when alignment missing and user explicitly asks “translate this sentence,” with quota.

On-device NMT is **not recommended** for v1 relaunch: model size, pair coverage, and literary quality fight the narrow-column reading focus unless offline is a hard requirement.

### 1.3 Speech (ASR / TTS)

| Use in reader flow | ASR need | TTS need | Fit |
| --- | --- | --- | --- |
| Hear word pronunciation | Low | High | System 1 |
| Read-aloud sentence | Medium | High | System 1–2 |
| Speak-to-define / oral quiz | High | Low | System 2 (later) |

| Stack | TTS | ASR | Notes |
| --- | --- | --- | --- |
| OS APIs (Web Speech, iOS/Android) | Free, instant | Variable accuracy | **Default for single-word TTS** |
| On-device neural (Piper/coqui mobile) | ~20–80 MB per voice | Heavy | Consider if OS voice poor for `es-es` |
| Cloud neural (Polly, Azure, etc.) | ~$4–16 / 1M chars | ~$0.006–0.024 / 15s | **Batch-cache** chapter titles, tutorial lines, top 1k lemmas |

**Recommendation**: **System 1 = OS TTS** on lemma string. **Import/ops** pre-generates audio for tutorial + optional “canonical” lemma list into object storage; client streams once, caches locally.

**ASR**: Defer to vocab **System 2** “say the word” until on-device/Web Speech accuracy validated for target pairs; not on critical path for reading.

### 1.4 Privacy and offline summary

| Capability | Default privacy | Offline default |
| --- | --- | --- |
| Dictionary | Local shard preferred | Yes with pack |
| Chapter translation view | No third party | Yes (text already local) |
| Sense disambiguation LLM | Sentence snippet egress | No → fall back to first gloss |
| TTS word | Local OS | Yes |
| Vocab quiz scoring | Local heuristics | Yes |

---

## 2. Cost-efficient vocabulary testing pipelines

**Goal** ([brief](investigation-brief.md)): test whether the reader **knows** a word and **nudge** next action without displacing reading.

### 2.1 What “knows” means (proposal)

| Level | Signal | Pipeline cost |
| --- | --- | --- |
| Recognition | Picks correct gloss among 3 distractors | **Low** — distractors from same POS in dictionary |
| Recall in context | Types or mentally recalls gloss; self-grade or cloze | **Low** — cloze from current sentence |
| Production | Speaks/writes word | **Medium** — ASR or LLM rubric (defer) |

Default product stance: **recall in context** on **saved words only**, triggered by **encounter count** and **time since last lookup**, not on every highlight.

### 2.2 Pipeline stages (cheap → expensive)

```
encounter heuristics (local)
        │
        ▼
┌───────────────────┐
│ Micro-prompt      │  hide gloss, show sentence with blank
│ (cloze from book) │  or multiple-choice gloss
└─────────┬─────────┘
          │ fail / repeat lookups
          ▼
┌───────────────────┐
│ Embedding similarity │  reader's gloss vs dictionary defs
│ (small model local)  │  optional pass/fail for typed recall
└─────────┬─────────┘
          │ still struggling + multi-sense
          ▼
┌───────────────────┐
│ LLM: one-line hint │  max 1 call per word per session
│ (cloud, capped)    │
└───────────────────┘
```

| Stage | Technique | When | Est. cost / 1k readers / month |
| --- | --- | --- | --- |
| 0 | Skip if `encounters < 2` or prompt declined in last 7d | Always | $0 |
| 1 | Cloze / MCQ from **aligned sentence** or current page | After 2nd sighting, max 1 prompt per 10 min reading | $0 |
| 2 | **Embedding** similarity (e.g. multilingual MiniLM ~90MB) | Optional typed recall | $0 marginal; one-time model host |
| 3 | **Batch cloud** translate example sentence for distractors | Precompute at import for top lemmas | Pennies at import |
| 4 | **LLM** contextual hint | >3 failed prompts same word | ~$0.001–0.01 per escalation × volume |

**Distractor generation without LLM**: same dictionary, same POS, Levenshtein distance on lemma, or random defs from frequency bucket.

### 2.3 Batch vs interactive

| Work | Where | Rationale |
| --- | --- | --- |
| Sense inventory for polysemous lemmas | Import | Avoid repeat LLM |
| Sentence-level alignment | Import + human QA | Reader stays read-only |
| Passage embeddings for book | Import (optional) | Similarity for “related words” review |
| Per-tap disambiguation | Interactive, cached | Only if >1 gloss and ambiguity score high |
| Review session generation | Nightly batch per user | Cheaper than inline LLM |

---

## 3. System 1 vs System 2 — decision table

**System 1**: sub-300ms, no LLM, reversible, keeps reading flow.  
**System 2**: reasoning, generative, or multi-step; explicit user intent or scheduled review.

| User moment | Path | Capability | Fallback |
| --- | --- | --- | --- |
| Tap word | **1** | Local/server dictionary + lemma | “No definition available” |
| See 4+ glosses | **1→2** | Heuristic: sort by POS match → optional LLM sense pick | Show all glosses (today) |
| Save word | **1** | Session write | — |
| Green highlight / encounter++ | **1** | Page-turn counter | — |
| Switch translation chapter | **1** | Fetch mapped chapter text | Disabled if no map |
| Hear word | **1** | OS TTS | Show IPA from dict if TTS fails |
| Swipe page | **1** | Pagination | — |
| Micro-recall after 2nd sighting | **1** | Cloze / MCQ | Snooze; no block |
| Open vocab list | **1** | List + remove | — |
| “Why this translation?” (future) | **2** | Retrieved aligned sentence + glossary overlap explain | Static help text |
| “Explain this paragraph” (future) | **2** | LLM with chapter context | Offer human chapter only |
| Import: propose chapter map | **2** (batch) | Glossary sim + USE + LLM tie-break | Human review tool |
| Oral recall quiz | **2** | ASR + fuzzy match | Type answer instead |
| Adaptive “what to review” | **2** (batch) | Heuristic SRS from encounters + prompt outcomes | Alphabetical list |

**Shared state**: One **vocabulary record** per `(user, document, pair, token)` with `encounters`, `lastPromptAt`, `promptOutcomes[]`, `preferredSenseId?` — System 1 and 2 read/write the same store ([data](../spec/platform/data.md) session shape extension).

---

## 4. Architecture sketch

::Embed{of="projects/lahilo/next/ai-platform-layers.excalidraw"}

### Module boundaries (proposal)

| Module | Owns | Interface |
| --- | --- | --- |
| **Lexicon** | Pickle/dict files, lemma index | `lookup(token, pair) → Gloss[]` |
| **Sense ranker** (optional) | Model + cache | `rank(glosses, sentence) → Gloss` |
| **Alignment store** | Chapter + span maps | `chapter(n) → text`, `spans(n) → [{src, tgt}]` |
| **Reader surface** | Pagination, tap, TTS trigger | Events only; no AI |
| **Prompt scheduler** | When to quiz | `onPageTurn(session) → Prompt?` |
| **Import enricher** | Batch jobs | Writes alignment + optional audio + embeddings |

---

## 5. Spec deltas

Changes relative to current specs. **Delta** = add/change unless marked **keep**.

### 5.1 [translation.md](../spec/platform/translation.md)

| Topic | Today | Proposed delta |
| --- | --- | --- |
| Runtime MT | None | **Keep** for chapter body; **add** optional escalation endpoint for sentence MT (flagged, rate-limited) |
| Lookup | Exact + lemma, no context | **Add** optional `context` or sentence hash for sense ranking; behavior unchanged if absent |
| Dictionary source | 2015 Wiktionary | **Add** path to updated or supplemental lexicon via import; **keep** CC licensing |
| Similarity / alignment | Glossary cosine; USE for titles | **Add** sentence/paragraph span alignment artifact; LLM assist **import-only** |
| On-device | N/A | **Add** normative **lexicon pack** format (versioned per pair) |
| Experimental `translation/` | Unused | **Replace** with sense-rank + escalation adapter behind Lexicon seam |

### 5.2 [reader.md](../spec/features/reader.md)

| Topic | Today | Proposed delta |
| --- | --- | --- |
| Translation view | Full chapter, no tap | **Optional**: sentence highlight sync if span alignment exists |
| TTS | None | **Add**: hear word on definition card (System 1) |
| Offline | Not specified | **Add**: degraded mode = local lexicon + cached chapter text |
| Progress | Character offset | **Keep**; prompts must not reset page |

### 5.3 [vocabulary.md](../spec/features/vocabulary.md)

| Topic | Today | Proposed delta |
| --- | --- | --- |
| Testing | None | **Add**: micro-prompts (cloze/MCQ), snooze, max frequency |
| Mastery | Encounter count only | **Add**: `promptOutcomes`, optional `masteryHint` (not shown as grade) |
| Definitions on reopen | Re-fetched | **Keep**; cache `preferredSenseId` per saved word |
| Cross-book vocab | Per session/book | **Defer**; document as future if cross-book ADR accepted |

### 5.4 [data.md](../spec/platform/data.md) / [API](../spec/platform/api.md)

| Topic | Proposed delta |
| --- | --- |
| Session vocabulary tuple | Extend compact array or object with optional sense + prompt fields (backward compatible) |
| Book storage | Optional `section_id=<n>/spans.json` or inline span index |
| `GET /definitions` | Query params: `fromLang`, `toLang`, optional `context` |
| New routes | `POST /sense/rank` (internal or client), `POST /translate/sentence` (escalation), optional `GET /lexicon/pack` metadata |

### 5.5 Claims ([translation.claims.json](../spec/platform/translation.claims.json))

| Claim | Action |
| --- | --- |
| `lemma-fallback` | **Keep** |
| `supported-pairs` | **Keep** until lexicon packs add pairs |
| `similarity-order`, `one-to-one`, `no-crossing` | **Keep** for chapter maps; **add** new claims for span alignment monotonicity if spans ship |

**New claims (proposed)**:
- Sense ranking with empty context returns same order as today.
- Micro-prompt never blocks page turn.
- LLM escalation requires explicit tap (“Get hint”).

---

## 6. Cost model sketch

Assumptions: **1k MAU**, **20k taps/reader/month**, **5%** taps ambiguous, **2%** get LLM sense or hint, **10 min** TTS/word/reader/month via OS (no cloud TTS).

| Line item | Fixed / month | Variable / 1k MAU |
| --- | --- | --- |
| S3 chapter + span storage | ~$5–20 | — |
| API Gateway + Lambda dictionary | — | ~$1–5 |
| DynamoDB sessions | ~$5 | — |
| LLM (5k calls × 500 tok) | — | ~$5–25 (model dependent) |
| Cloud TTS (if used for 10% words) | — | ~$2–10 |
| Embedding / batch import (amortized) | — | ~$1 |

**Knobs**: lower LLM with better import sense DB; raise ambiguity threshold; shrink lexicon pack; disable sentence MT; cap hints per day.

---

## 7. Dependencies and risks

| Dependency | Blocks | Mitigation |
| --- | --- | --- |
| Import span alignment + QA | Side-by-side sentence UX | Ship chapter-level first; spans beta per book |
| Lexicon pack pipeline | Offline + hybrid lookup | Start with server-only cache; add pack |
| Session schema migration | Prompt outcomes | Optional fields; default old clients |
| Human alignment quality ([gaps](../spec/gaps.md)) | Translation switch trust | Re-run `map_consecutive_similarity` + review tool before relaunch |
| Multi-sense Wiktionary entries | Sense ranker value | Measure % taps with >2 glosses on sample chapters |

**Risks**: Over-prompting → **mitigate** with scheduler caps. LLM latency → **never** on first tap. Two products (reader vs tutor) → **single** prompt surface on definition card / thin bar.

---

## 8. Options compared (design-it-twice)

### Lookup plane

| | **A: Server-only** | **B: Hybrid shard (pick)** |
| --- | --- | --- |
| Leverage | One API | Client owns hot path |
| Offline | Poor | Good |
| Ops | Simple | Pack versioning |

### Vocab testing

| | **A: Heuristic-only** | **B: Hybrid escalate (pick)** |
| --- | --- | --- |
| Pedagogy | Counts + manual review list | Cloze + hints |
| Cost | $0 | Bounded LLM |
| Spec change | Minimal | vocabulary.md + session fields |

**Revisit hybrid lookup** if web-only launch with no install and no IndexedDB budget—then server + aggressive CDN cache is acceptable.

---

## 9. What this proposal does not decide

- Rewrite vs extend legacy repo ([brief open questions](investigation-brief.md#business-and-legacy))
- Cross-book vocabulary
- Full SRS schedule vs opportunistic prompts only
- Web-only vs Capacitor/Tauri mobile packaging

---

*Investigation deliverable for Lahilo next. No implementation authorized.*
