---
title: Lahilo next — investigation brief
summary: Goals, constraints, and evaluation frame for proposals to rebuild
  Lahilo for the cost-efficient AI era.
tags: [ lahilo, brief, strategy ]
links:
  - projects/lahilo/spec/overview.md
  - projects/lahilo/spec/gaps.md
id: 8a8b7d3c97
---

# Lahilo next — investigation brief

This brief frames **investigation and proposals only**. It does not authorize implementation, replace existing [feature specs](../spec/overview.md), or commit to a single architecture. Proposals that emerge should be compared against this frame before any build is planned.

## Why investigate now

The current Lahilo ([knowledge base](../README.md)) delivers a credible core: read real books page by page, tap for dictionary meanings, save words, recall from context, and fall back to a human-translated chapter. That pedagogy—**vocabulary in context, effortful recall, translation as scaffold**—remains the owner's anchor.

The shipped product also carries technical debt, incomplete surfaces (translation view collapse, difficulty filters, review), and a platform model built around **pre-bundled Wiktionary pickles and operator-aligned chapters**, not runtime AI. A "newer, better" Lahilo should preserve what works for learners while deliberately choosing where **cheap, fast paths** (System 1–like: dictionary hit, highlight, swipe, local TTS) end and where **heavier reasoning** (contextual sense disambiguation, generative hints, alignment repair, adaptive scheduling) pays off—in a **cost-efficient** way.

## Goals

1. **Strengthen the learning loop** — Not only save and count sightings, but **test whether the reader knows a word** and **nudge the next action** (re-read sentence, try recall, light review, or keep reading) without turning the app into a flashcard grinder.
2. **Keep reading central** — The book stays the primary surface; vocabulary tooling supports flow rather than interrupting it.
3. **Use AI selectively** — Prefer on-device or cached capabilities (voice, translation, small models) where latency and unit economics allow; use cloud LLMs only where quality or task complexity clearly requires it, with measurable benefit over baselines.
4. **Propose a coherent product** — Each workstream returns **options and tradeoffs**, not a single mandated stack. A later phase will merge winners into a spec and plan.
5. **Learn from the legacy codebase without being bound by it** — [Gaps](../spec/gaps.md) and platform docs inform risks and salvageable assets (alignment demos, dictionary pipeline, design system); greenfield choices are allowed where proposals justify them.

## Constraints

### Cost-efficient AI era

- **Unit economics matter**: proposals must sketch **who pays per session** (inference, storage, sync) and **order-of-magnitude cost per active reader per month** for any cloud AI, with assumptions stated.
- **Tiered intelligence**: default UX should work with **no LLM** (dictionary + human-aligned chapters + heuristics). AI enhancements are **additive lanes** with fallbacks.
- **Batch vs interactive**: expensive work (chapter alignment QA, sense inventory, content enrichment) belongs in **import/ops pipelines**, not on every page turn.
- **Caching and locality**: repeated lookups, lemma forms, passage embeddings, and TTS for common phrases should be **cacheable or on-device** where platforms allow.

### Product and scope

- **Investigation deliverable**: written proposals with evidence (comps, small prototypes, or back-of-envelope models)—not production code in this phase unless a spike is explicitly scoped.
- **Audience unchanged unless proposed**: adult intermediate readers of Spanish, English, and French in paired combinations; visitors and organizations remain in scope for proposals that touch library or groups.
- **Licensing and content**: public-domain and CC-aligned sources remain the default; proposals that ingest new content types must address rights and operator workflow.

### Technical reality checks

- Web plus mobile (or explicit choice to prioritize one) should be stated in each proposal.
- Offline or degraded-network reading is a **plus** for proposals that touch lookup or voice; not mandatory for every option.
- Do not assume the hosted legacy service or catalog is available; proposals should stand on **importable content + dictionaries** as the baseline.

## Open questions

These are intentionally unsettled. Quality proposals should **address or narrow** the ones in their domain, not answer all of them.

### Pedagogy and measurement

- What does **"knows the word"** mean in Lahilo—recognition in context, recall of gloss, or production—and how often should we probe without harming reading flow?
- Should spaced repetition live **inside the reader** (micro-prompts on highlights), **beside it** (short review sessions), or **both**?
- How much should the app **teach** (strategies, tutorials) versus **infer** mastery from behavior (skips lookups, reading speed, successful recall)?

### Content and alignment

- Is **chapter-level** human-aligned translation still sufficient, or does the next product need **passage- or sentence-level** alignment for side-by-side or AI-assisted glosses ([concepts](../design/concepts.md))?
- Who operates alignment QA when AI pre-aligns—same operator model, crowd, or automated metrics only?
- Should vocabulary be **per book/session only** (today) or **cross-book** for a language pair?

### AI and platform

- Where is **contextual disambiguation** (which sense of a word) worth an LLM call versus dictionary + surrounding lemmas?
- What is the **minimum on-device stack** (WebGPU, OS APIs, packaged models) for acceptable **pronunciation, listen-and-read, or phrase translation** on mid-range phones?
- Can **System 1 paths** (instant tap, green highlight, swipe) share state with **System 2 paths** (explain this paragraph, generate a cloze) without two different products?

### Business and legacy

- Fix-and-extend the existing repo versus **new repo / rewrite**—criteria for the decision?
- Which [gaps](../spec/gaps.md) are **blockers for relaunch** versus acceptable v2 deferrals?

## What quality proposals must include

Each proposal document should be **self-contained** (readable without this brief) and include the sections below. Length: roughly **3–8 pages** unless a narrow spike warrants shorter.

### 1. Pedagogy

- Target learning behaviors and how the proposal **tests vocabulary** and **prods** the reader (timing, friction, failure handling).
- Explicit stance on **recall vs recognition**, hints, and relation to the existing tutorial habit (save → recall on next sighting → use translation view).
- Risks of **over-notification**, **gamification fatigue**, or **displacing reading time**; mitigations.

### 2. UX signals

- **Observable UX**: what the reader sees, taps, or hears in the core loop (with wire-level description or link to mockup).
- **Success signals** for UX (e.g. fewer repeat lookups for same word, session length, return rate)—aligned with proposal pedagogy.
- Accessibility and **narrow-column mobile** constraints per [design](../design/design.md); note any deliberate departures.

### 3. Technical options

- At least **two viable options** (e.g. heuristic-only vs hybrid LLM, on-device vs cloud TTS) with **interfaces** sketched (where data lives, sync, import pipeline touchpoints).
- Relation to legacy: **reuse** ([translation](../spec/platform/translation.md), [reader](../spec/features/reader.md), [vocabulary](../spec/features/vocabulary.md)) vs replace.
- **Failure modes**: offline, LLM timeout, bad alignment, unsupported pair—what the user experiences.

### 4. Cost model sketch

- Table or bullet model: **fixed** (storage, one-time import) vs **variable** (per lookup, per review minute, per MB sync).
- Assumed **DAU/MAU** or "per 1k readers" scale for cloud costs.
- **Knobs** to reduce cost (smaller model, cache TTL, batch precompute, feature flags).

### Optional sections (when relevant)

- **Competitive / comp products** (reading-first language apps, AI tutors)—honest comparison.
- **Spike plan** — what to build in ≤1 week to de-risk the riskiest assumption.
- **Open questions left unresolved** and what data would settle them.

## Recommended parallel workstreams

Run these **in parallel** so proposals can be composed later without serial bottlenecks. Each stream owns one proposal (or a small set of tightly related options).

| Stream | Focus | Primary legacy touchpoints | Proposal emphasis |
| --- | --- | --- | --- |
| **A — Vocabulary loop** | Testing recall, scheduling nudges, cross-book vs per-book, review UI | [Vocabulary](../spec/features/vocabulary.md), concept review mockup | Pedagogy + UX signals; minimal AI |
| **B — Reader intelligence** | Tap-to-meaning: dictionary, lemma, contextual sense, generative micro-gloss | [Translation](../spec/platform/translation.md), reader lookup | Technical options + cost (per tap) |
| **C — Voice & multimodal** | On-device TTS, listen-along, speak-back, phrase audio | None in legacy | On-device stack, latency, offline |
| **D — Translation & alignment** | Chapter vs passage alignment, AI-assisted import, runtime translation policy | [Translation](../spec/platform/translation.md), [content import](../spec/platform/content-import.md), alignment demo | Batch cost, QA workflow, no-runtime-MT default |
| **E — Explore & library** | Discovery, difficulty, covers, continue reading, org shelves | [Explore](../spec/features/explore.md), concepts | Mostly product/UX; light AI for metadata |
| **F — Platform & foundation** | Auth, data model, sync, web/mobile, greenfield vs extend repo | [Architecture](../spec/architecture.md), [gaps](../spec/gaps.md) | Enables other streams; state dependencies |

Streams **A** and **B** are the strategic core for the owner's themes (test vocab, prod along, System 1 vs heavy reasoning). **C** and **D** feed **B** and the translation view. **E** and **F** can start from documented gaps but should not block pedagogy prototypes on paper.

```mermaid
flowchart LR
  subgraph core [Core learning]
    A[Vocabulary loop]
    B[Reader intelligence]
  end
  subgraph enable [Enablers]
    C[Voice]
    D[Alignment]
    F[Platform]
  end
  E[Explore]
  C --> B
  D --> B
  F --> A
  F --> B
  A --> B
  E --> A
```

*If Mermaid is not rendered, dependences are: Platform enables A and B; Voice and Alignment feed Reader intelligence; Vocabulary loop pairs with Reader; Explore supports Vocabulary.*

## How proposals should be evaluated

Use a **common scorecard** when comparing proposals (numerical optional; narrative required).

| Criterion | Question |
| --- | --- |
| **Pedagogical fit** | Does it strengthen context + recall + scaffold without killing reading flow? |
| **Evidence** | Are claims backed by comps, models, or a spike plan—not assertion? |
| **Cost at scale** | Is the variable cost plausible at 1k / 10k MAU with stated knobs? |
| **Tiered fallback** | Does core reading work without cloud AI? |
| **Ship path** | Clear MVP slice vs later; dependencies on other streams? |
| **Legacy leverage** | Reuse that reduces time without locking in fatal debt? |
| **Risk honesty** | Failure modes and content/alignment risks named? |

**Composition rule for the next phase**: prefer a **single product narrative** that picks one option per stream (or explicitly merges streams), resolves conflicts (e.g. cross-book vocab vs per-book highlights), and updates [overview](../spec/overview.md) and feature specs only after owner review—not by overwriting specs during investigation.

## Assumptions (stated for the record)

- Owner remains committed to **reading real books** as the primary method, not chat-only tutoring.
- **English, Spanish, and French** remain the first market unless a proposal argues otherwise with user evidence.
- Investigation may recommend **deprecating** parts of the legacy app (e.g. unused experimental translators) without migrating feature parity.
- No proposal is required to fix every item in [gaps](../spec/gaps.md) unless it claims "relaunch-ready legacy fix."

## Next steps after this brief

1. Assign owners or agents to workstreams **A–F** with due dates for proposal docs under `projects/lahilo/next/proposals/`.
2. Optionally run a **short grilling round** on the highest-uncertainty open questions before deep writing.
3. Hold a **readout** to score proposals on the table above and draft a single **direction memo** linking chosen options.
4. Only then invoke **to-spec** and **writing-plans** skills for the merged direction.
