---
doc: 1
title: Studio
summary: Importing text, aligning translations, auditing quality, preparing lessons, and sharing assignments.
tags: [lahilo]
id: 891cf1a901
---

# Studio

Studio is where a reader or teacher prepares material. Everything runs in the browser by default.

## Import

Paste text or open a `.txt` or `.md` file, from 10 words up to 60,000 characters. Blank lines separate paragraphs, and lines such as `# Title` or `Chapter 2` start chapters. The language is detected and the level estimated.

A translation can be pasted, generated on the device where the browser supports it, or left out. Before saving, the importer shows each aligned pair, highlights uncertain ones, and lets the author edit either side or join a pair with the next.

## Alignment

`src/core/align.ts` finds the cheapest path through both texts. Cost combines the ratio of lengths and the overlap between dictionary translations of the source words and the words of the target. It allows one-to-many matches up to three sentences and, at a high cost, unmatched sentences.

## Quality check

Every book, imported or built in, gets a score out of 100 and an estimated level. The estimate uses average sentence length and the share of uncommon words, calibrated against the hand-leveled library.

The check reports a wrong language, very short text, a level two or more bands off, long sentences for the level, words missing from the dictionary, formatting leftovers, repeated passages, unmatched or loosely aligned passages, key words absent from the text, and missing questions. Errors cost 25 points, warnings 10, and notes 2.

**Run in-depth review** adds an AI audit for mistranslations and unsuitable content.

## Lessons

A lesson holds key words, multiple-choice questions, and notes. **Quick draft** builds one locally: six key words suited to the level, three passage-matching questions, and up to three grammar notes found by pattern. **Draft with AI** writes comprehension questions and notes. The author can also write a lesson by hand.

Drafts stay drafts until the author approves them. An approved lesson for a built-in book overrides the original on that device and can be restored.

## Sharing and assignments

An imported text and its lesson export as a `.lahilo.json` reading pack, optionally with a sender, due date, and instructions. Opening the pack in another browser adds the book, and assigned books lead that reader's recommendations. Results are not sent back to the teacher.

## AI for imported text

Imported texts get an on-device quality check and lesson as soon as they are added. When the server operator has turned on AI for imports, **Run in-depth review** and **Draft with AI** also appear.

Each use opens a confirmation saying the text will go to an AI provider and may be logged. Choosing **Confirm and send once** also confirms that the author has the right to send the text, and applies to that request only. For long texts, the confirmation says how many passages will be sent. If the request fails, the on-device results are unaffected. See [AI assistance](../platform/ai.md#imported-text), including [what is required before enabling it live](../platform/ai.md#before-enabling-it-live).

Source: `src/screens/Studio.tsx`, `src/core/analyze.ts`, `src/core/align.ts`.
