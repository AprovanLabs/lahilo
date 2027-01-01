---
doc: 1
title: Vocabulary and recall
summary: How words are saved, scheduled, tested, and managed.
tags: [lahilo]
id: 160b9a132e
---

# Vocabulary and recall

A saved word is keyed by language pair and dictionary form. It carries the meaning, the passage it came from with its translation, and counts of sightings, lookups, and answers. Prompts inside the reader are described in [Reading](reader.md#recall-prompts).

## Schedule

Each word has a stage from 0 to 5. The wait before the next review is 0, 10 minutes, 1 day, 3 days, 7 days, and 21 days.

| Grade | Effect |
| --- | --- |
| Again | Down two stages; due in one minute |
| Hard | Stage held, at least 1; due after half the interval |
| Good | Up one stage |
| Easy | Up two stages |

A correct answer given with more than half the interval left earns no promotion, so cramming cannot fake mastery. Grades come from behavior: a wrong answer is Again; a hint, a near miss, or more than 15 seconds is Hard; a typed answer under 8 seconds is Easy.

The app groups stages as New, Learning (up to 2), Familiar (3), and Known (4 and 5).

## Exercises

Exercises get harder as a word gets stronger.

| Stage | Exercise |
| --- | --- |
| 0 | Choose the meaning from four options. Every third such item is spoken aloud when a voice is installed. |
| 1–2 | Choose the word that fills the gap in the original sentence, with its translation shown. |
| 3–5 | Type the missing word. |

Without a usable sentence, the middle stages fall back to choosing and the upper stages to self-graded recall. Wrong options come from a hand-checked list of everyday words, prefer the same part of speech, avoid overlapping meanings, and take a similar ending in gap exercises. Typed answers forgive missing accents, one typo in words of five or more letters, and the dictionary form, all graded Hard.

A hint removes one wrong option or reveals the first letters. For typed and recall exercises, AI can replace that with a richer hint, which is rejected if it contains the answer.

## Review

A session holds up to eight due words, led by those most overdue, most often missed, weakest, and most looked up. A missed word returns once at the end as an easier question that is not graded. Readers can also practice ahead or drill weak words.

## Chapter check

After each chapter the reader is offered a short check or can skip it. It asks about four words from the chapter, preferring saved words, then looked-up words, then key words. The lesson's comprehension questions follow on the last chapter. A book without usable questions gets two passage-matching questions per chapter when it has a translation.

Answers on saved words update their schedule. The summary offers to save missed words for review. The score feeds [level suggestions](guidance.md).

## Words and study sets

The Words screen lists saved words with search, filters, and sorting. A reader can edit a meaning, mark a word known, relearn it, or remove it.

Study sets cover seven topics and four frequency bands up to rank 3,000. **Learn next 10** adds a batch, and **Know it** marks a word as known. Words can be exported as CSV from Settings.

Source: `src/core/srs.ts`, `src/core/quiz.ts`, `src/screens/Review.tsx`, `Check.tsx`, `Words.tsx`.
