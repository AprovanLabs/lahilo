---
title: Lahilo next — pedagogy & product proposals
tags: [ lahilo, proposals, pedagogy, strategy ]
links:
  - projects/lahilo/next/investigation-brief.md
  - projects/lahilo/spec/features/vocabulary.md
  - projects/lahilo/spec/gaps.md
summary: Concrete options for assessing vocabulary, nudging learners, and using
  AI without breaking the reading-first spine.
id: e11c594c84
---

# Lahilo next — pedagogy & product proposals

This document is **workstream A** (vocabulary loop) expanded for cross-cutting pedagogy themes: what “knows the word” means, how to prod the reader, where AI earns its cost, and what cheaper inference enables. It follows the frame in [Lahilo next — investigation brief](investigation-brief.md) and grounds options in [Vocabulary](../spec/features/vocabulary.md), [overview](../spec/overview.md) core ideas, [gaps](../spec/gaps.md), and [design concepts](../design/concepts.md).

**Spine to preserve:** read authentic text → tap for dictionary meaning → save words → **try recall on next sighting** → use translation chapter as scaffold. Reading stays primary; vocabulary tooling must not turn Lahilo into a flashcard app.

---

## Stance on “knows the word”

Lahilo today **does not test** knowledge. It counts **sightings** after save and teaches a habit (tutorial): recall before opening the card. That is **recognition-with-effort** in context, not production and not a scored quiz.

For proposals, we treat mastery as **layered signals**, cheapest first:

| Layer | What it measures | Cost | Fragility |
| --- | --- | --- | --- |
| **Behavioral** | Skips lookup on green highlight; shorter time-to-tap; keeps reading | None | Ambiguous (boredom vs knowledge) |
| **Self-report** | Reader taps “I knew it” / “still learning” after recall attempt | None | Honesty, habituation |
| **In-text probe** | Must type gloss or pick sense before card unlocks (optional mode) | Low UI friction | Fatigue if overused |
| **Review probe** | Same word in saved sentence, cloze or gloss recall **outside** flow | Low–med (storage) | Displaces reading if sessions run long |
| **External check** | Speech or free translation | High (AI + UX) | Not aligned with book-first spine |

**Recommendation across proposals:** optimize for **in-text recognition + effortful recall** (tutorial model), use **review** for words that stay “still learning” after several in-text encounters, and reserve **LLM** for sense quality and hint wording—not for certifying mastery on every tap.

---

## Assessment proposals

### Proposal A1 — Behavioral mastery (infer, don’t ask)

**User story:** As a reader, I keep reading without extra prompts; the app quietly notices when I stop looking up a word I used to tap.

**Learning hypothesis:** Stable reduction in lookup rate on highlighted forms **after** early lookups, combined with continued page turns, correlates with contextual recognition better than explicit quizzes for intermediate readers.

**Mechanism:** Per saved word, track `{ lookups, sightings, skips }` where **skip** = highlight visible, reader turns page or taps another word without opening the card within N seconds. Promote internal state to **likely known** after thresholds (e.g. 3+ sightings, 0 lookups on last 2 sightings). No UI change in v1; optional subtle list badge later.

**Cost posture:** **Low AI** (zero). Server counters or client-only aggregates; sync with session model.

**Risks:** Reader ignores highlights; false “known” if they skim. **Mitigation:** require at least one successful **self-report** or lookup before promotions; decay state if they lookup again.

---

### Proposal A2 — In-text recall gate (tutorial+, opt-in)

**User story:** When I tap a green highlight, I try to remember the meaning first; I can reveal the definition or mark “still learning.”

**Learning hypothesis:** A **single tap path** that defaults to recall attempt (card hidden or dimmed) strengthens retrieval practice without leaving the page.

**Mechanism:** On tap saved word: show **“What did it mean?”** with actions **Show definition** / **Knew it** / **Still learning**. Same dictionary card as today after show. Persist grades for scheduling (links to B2).

**Cost posture:** **Low AI**. Matches existing tutorial copy; extends definition card.

**Risks:** Extra friction every tap; power users rebel. **Mitigation:** default off for “fast lookup” mode in settings; only auto-gate after tutorial until first 20 self-grades.

---

### Proposal A3 — Sentence shelf review (beside the reader)

**User story:** When I have five minutes, I review words in the sentences where I saved them—not generic flashcards.

**Learning hypothesis:** **Context-bound SRS** beats isolated L2–L1 pairs because the sentence is the retrieval cue (concept: [Shared vocabulary and review](../design/concepts.md)).

**Mechanism:** On save, store **sentence snapshot** (page text window around word, ~120 chars). Review queue shows sentence with word blanked (cloze) or highlighted; user recalls, then flips to gloss. Schedule via **SM-2 variant** on grades from A2 or review buttons. Cap **5 items or 3 minutes** per session entry point from vocab list.

**Cost posture:** **Low AI** for v1 (stored sentence + blank lemma). **Med AI** if cloze or paraphrase is LLM-generated per sentence.

**Risks:** `gaps.md` notes no review UI today; duplicates reading time. **Mitigation:** entry only from list badge “3 due,” never modal interrupt mid-chapter.

---

### Proposal A4 — Cross-book vocabulary (language-pair ledger)

**User story:** Words I learn in one book carry to another book in the same pair; highlights reflect **lemma** not exact form only.

**Learning hypothesis:** Re-encountering lemmas across books accelerates acquisition; per-book sessions alone undercount transfer.

**Mechanism:** Lift saves to **language-pair level** with lemma key (reuse lemmatizer from [translation](../spec/platform/translation.md)). Reader still scopes **highlights** per book but list and SRS merge by lemma. Open question from gaps: explicitly resolved as **product choice**.

**Cost posture:** **Low AI**. Data model + highlight normalization; conflict if two senses same lemma.

**Risks:** Wrong sense across books; storage growth. **Mitigation:** sense tied to first save’s dictionary entry id; split card if reader reports wrong sense (manual, rare).

---

### Proposal A5 — Light classifier “hesitation” (System 1.5)

**User story:** The app only nudges recall on words where I seem unsure—not every green word.

**Learning hypothesis:** Targeted probes beat universal gates; **hesitation** (long press hover, repeated tap open/close, immediate translation view flip) predicts need.

**Mechanism:** On-device rules: if `time_to_open_card > 2s` or `lookup_repeat_within_24h`, next sighting shows A2 gate. Optional tiny classifier on `{ sightings, lookups, dwell }` trained offline—no LLM at runtime.

**Cost posture:** **Low AI** (rules default; optional batch-trained model).

**Risks:** Creepy or inconsistent. **Mitigation:** explain in tutorial; user can disable “smart nudges.”

---

## Prodding along proposals

### Proposal B1 — Spacing from self-grade only (minimal SRS)

**User story:** Words I mark “still learning” come back in review sooner; “knew it” words fade from the queue.

**Learning hypothesis:** **Self-paced spacing** without a heavy algorithm is enough for MVP if tied to A2/A3.

**Mechanism:** Intervals: still learning → due in 1 day, 3 days, 7…; knew it → 14, 30 days optional touch-up. No in-reader interrupt.

**Cost posture:** **Low AI**.

**Risks:** Under-review if users always tap “knew it.” **Mitigation:** occasional A3 pull even for “knew” long-interval.

---

### Proposal B2 — In-reader due-word nudge

**User story:** When a due word appears on the page I’m reading, a small cue reminds me to try recall before tapping.

**Learning hypothesis:** **Embedding review in reading** maximizes transfer; timing beats separate app sessions for motivated readers.

**Mechanism:** On page render, if lemma in **due set**, subtle dot on vocab control or first highlight pulse once per session per word. Tapping follows A2. Does not block page turn.

**Cost posture:** **Low AI**.

**Risks:** Notification fatigue (`investigation-brief` risk). **Mitigation:** max 1 nudge per page; respect “quiet reading” setting.

---

### Proposal B3 — Difficulty & explore hooks

**User story:** I pick books that match my level; the app suggests the next book when I’m finishing one with fewer lookups per page.

**Learning hypothesis:** **Appropriate difficulty** sustains flow; lookup density is a crude but cheap proficiency signal.

**Mechanism:** Define **reader strain** = lookups per 1k characters rolling. Explore sorts/filters use operator **difficulty** when present (`gaps.md`: difficulty not wired); fallback strain bands from anonymous aggregates. “Continue” row prioritizes in-progress books.

**Cost posture:** **Low AI**; **med** if LLM labels book CEFR at import.

**Risks:** Wrong recommendations; missing metadata. **Mitigation:** show why (“fewer new words”) not black-box score.

---

### Proposal B4 — Organization “focus words” (teacher hook)

**User story:** As a class member, I see which words the group emphasizes for this book; my saves sync to a shared optional list.

**Learning hypothesis:** **Social salience** increases save rate and review completion without mandatory assignments.

**Mechanism:** Operator or future teacher UI uploads **focus lemma list** per org book. Banner or chapter list shows count; optional filter highlights focus lemmas in green border. No grading export in v1. Builds on [organizations](../spec/features/organizations.md) shelf model.

**Cost posture:** **Low AI**.

**Risks:** Privacy (shared saves); admin burden. **Mitigation:** opt-in share per word; default private saves.

---

### Proposal B5 — Progress prods (reading-first)

**User story:** I get a gentle “continue chapter 4” or “you saved 8 words this week” nudge on Explore—not mid-page.

**Learning hypothesis:** **Return prompts** increase sessions; vocabulary counts motivate without gamification layers.

**Mechanism:** Email/push optional; in-app only **Continue reading** card and weekly saved-word count on Explore. No streaks or XP.

**Cost posture:** **Low AI**.

**Risks:** Feels like Duolingo. **Mitigation:** copy stays literary (“pick up where you left off”).

---

## AI: where it helps vs rules / SRS

### Proposal C1 — Dictionary-first tap (System 1 baseline)

**User story:** Tap always returns Wiktionary gloss in &lt;100 ms; AI never blocks the loop.

**Learning hypothesis:** Fast meaning supports flow; **slow LLM** on every tap harms reading rhythm and teaches lookup dependence.

**Mechanism:** Keep `Dictionary.translate` + lemma path; optional **async** enrich later (see C2).

**Cost posture:** **Low AI** (required baseline per investigation brief).

**Risks:** Wrong sense without context. Accept or address in C2.

---

### Proposal C2 — Contextual sense pick (hybrid, on-demand)

**User story:** When a word is polysemous, I see the sense that fits **this sentence**; I can switch senses manually.

**Learning hypothesis:** Correct sense in context deepens comprehension; one-time disambiguation per sentence+word is worth **bounded** inference.

**Mechanism:** Cache key `(book_id, sentence_hash, lemma)`. On miss: small LLM or classifier ranks dictionary senses using sentence + prev sentence. Show primary sense; “other meanings” collapsed. Batch precompute for **focus words** at import.

**Cost posture:** **Med–high AI** variable per unique sentence; **low** at scale with cache + batch.

**Risks:** Hallucinated gloss; license on generated text. **Mitigation:** never replace dictionary entry; only reorder/highlight existing defs.

---

### Proposal C3 — Hint-only LLM on recall failure (System 2)

**User story:** When I fail in-text recall, I ask for a **hint**—not the full answer—in my language.

**Learning hypothesis:** **Generation** adds value when it scaffolds retrieval (etymology, collocation, simpler paraphrase) vs showing definition immediately.

**Mechanism:** After failed recall, **Hint** issues one short LLM call with prompt: sentence + target word + pedagogical constraint (no direct translation of word). Rate limit per word per day.

**Cost posture:** **Med AI** (only on struggle paths, capped).

**Risks:** Hint leaks answer; cost spikes if users spam. **Mitigation:** 2 hints max then show definition; telemetry on hint→success.

---

### Proposal C4 — Import-time enrichment (batch System 2)

**User story:** As a reader I don’t wait; books arrive with better alignment and sense tags already done.

**Learning hypothesis:** **Batch AI** improves runtime experience without per-page inference—aligned with brief’s batch vs interactive rule.

**Mechanism:** Pipeline: passage alignment QA, sense inventory for high-frequency lemmas, TTS clips for chapter openers. Reader stays C1/C2 at runtime.

**Cost posture:** **High AI** one-time per book; amortized over readers.

**Risks:** Operator workflow complexity (`gaps.md` alignment quality). **Mitigation:** human sign-off on samples; glossary comparator gates auto-merge.

---

## Jevons paradox: cheaper inference, what to do more of

If marginal **per-token** cost falls 10×, the product should **not** 10× LLM calls per page—that would **harm** outcomes (interruption, answer leakage, shallow reading). Prefer:

| Do more of | Why | Learning outcome |
| --- | --- | --- |
| **Cached contextual senses** (C2) | Fixed cost per book, zero marginal on re-reads | Better comprehension without slower taps |
| **Batch alignment / QA** (C4) | Side-by-side concepts need passage alignment | Richer scaffold without runtime MT |
| **Hint quality** (C3) on struggle only | Cheap enough to offer generous hints | Better retrieval practice vs giving up |
| **Personalized cloze** in A3 | Generate variant sentences offline | More review variety without generic cards |
| **On-device TTS** (other stream) | Voice marginal cost → listen-along | Exposure hours without cloud |

| Do **not** scale linearly with cheap tokens | Why |
| --- | --- |
| Chat tutor replacing the book | Breaks spine; competes with reading time |
| LLM on every word tap | Faster dependency; no retrieval interval |
| Auto-translate whole page at runtime | Replaces matched-chapter pedagogy |
| Grading essays / production | Different product; high fragility |

**Rule:** reinvest savings into **breadth** (more books aligned, more languages) and **depth on failure paths** (hints, review clozes), not into **frequency** of interruptive intelligence.

---

## Cost model sketch (vocabulary loop)

Assumptions: 1k MAU, 20 reading sessions/month, 15 saves/session, 50 taps/session, 10% taps polysemous, 5% recall attempts use hint.

| Path | Calls / reader / month | @ $0.001/call | Notes |
| --- | --- | --- | --- |
| Dictionary tap (C1) | 0 | $0 | Baseline |
| Sense disambiguation (C2) | ~30 unique caches | ~$0.03 | After cache warm |
| Hints (C3) | ~7.5 | ~$0.008 | Struggle only |
| Review SRS (A3/B1) | 0 LLM | $0 | Storage ≈ negligible |
| Batch import (C4) | — | per book | Ops budget |

**Knobs:** cache TTL ↑, smaller model for sense rank, precompute focus lemmas, feature flag LLM hints per org.

---

## UX signals (cross-cutting)

Success metrics aligned with pedagogy:

- **Repeat lookup rate** on saved words ↓ over 30 days (A1, A2).
- **Review completion** when due ≤ 3 (A3, B1) without ↓ session length.
- **Translation view use** stable or ↓ as recall ↑ (scaffold, not crutch).
- **Return within 7 days** (B5).
- **Qualitative:** reader reports “still feels like reading.”

All proposals respect **narrow column**, green/purple language cues, and minimal chrome per [design](../design/design.md).

---

## Ranked shortlist

| Rank | Bundle | Why |
| --- | --- | --- |
| **1** | **A2 + B1 + A3** | Implements spec/tutorial habit with measurable grades, cheap SRS, context review—fills biggest gap (no review) without LLM dependency |
| **2** | **A1 + A5** | Improves personalization once A2 exists; keeps default UX quiet |
| **3** | **C1 + C2 (cached)** | Quality on tap without blocking; batch warm for top lemmas |
| **4** | **B2** | Only after fatigue data from A2; high value for motivated minority |
| **5** | **A4** | Strong for power users; data model cost; sense ambiguity |
| **6** | **B4** | Differentiator for orgs; needs product ops story |
| **7** | **C3** | Add when struggle path volume justifies; Jevons-friendly |
| **8** | **B3, B5** | Explore polish; depends on metadata fixes in gaps |

**Deprioritize for pedagogy MVP:** full chat tutor, speech production grading, universal LLM tap, cross-book without lemma sense policy.

---

## What to prototype first

**Spike 1 (≤1 week, paper + widget):** **A2 + A3** on [reader-demo](../../demos/reader-demo.tsx)—recall gate on saved tap + three-item review deck with stored sentence and blanked word. Validate friction with 3 readers; measure taps to complete vs today.

**Spike 2 (parallel, data):** **A1** counters on same demo—log skips vs lookups; check if promotion thresholds correlate with self-grades from Spike 1.

**Spike 3 (only if Spike 1 sense errors hurt):** **C2** mock with hand-picked sentences and dictionary sense list—no production LLM; measure “right sense” rate vs human pick.

Do **not** prototype org focus words or cross-book until Spike 1 scheduling and sentence storage format are stable.

---

## Open questions left

- Opt-in vs default for A2 recall gate after tutorial.
- Maximum review session length before it harms “reading first” positioning.
- Whether organizations need export (CSV of saves) before B4 is viable.
- Cross-book (A4) vs per-book highlights: single direction memo must choose.

---

## Relation to other workstreams

- **B (Reader intelligence):** C2/C3 depend on tap path and dictionary schema from stream B.
- **D (Alignment):** A3 sentence shelf quality improves with passage alignment, not only chapter.
- **F (Platform):** A4, session sync, and review queue need data model decisions early.

Next phase: merge ranked options with other `proposals/` streams into a direction memo, then **to-spec** updates to [vocabulary](../spec/features/vocabulary.md) and new review feature slice.
