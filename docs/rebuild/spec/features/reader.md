---
doc: 1
title: Reading
summary: Pages, lookup, translation views, read-aloud, and recall prompts in the reader.
tags: [lahilo]
id: 349eac8f6e
---

# Reading

![A quick check beside a page in the reader](../screenshots/reader.png)

## Pages

Pages are built from whole passages to fit the window and the chosen text size, and they prefer to break between paragraphs. Changing the window or text size repaginates around the same passage. A scrolling layout shows the whole chapter instead. Line breaks inside imported text are kept.

Progress is stored as a chapter and passage index, so reopening a book returns to the same place on any screen size.

## Looking up a word

Tapping a word opens a card with its dictionary form, how common it is, and its meanings. When a word has several meanings, the one that appears in the aligned translation comes first and is marked "Used in this passage". Expressions of up to four words are shown too and can be saved. For a word the dictionary lacks, the reader can type their own meaning.

Saved words are highlighted in green in every book, including other inflected forms. Key words from the lesson have a dotted purple underline.

## Translation

- The small mark after each passage opens help for that passage: its translation, read-aloud, and **Break it down**, which lists hard words, expressions, and a grammar pattern.
- **Side by side** shows both languages in columns, or by paragraph on screens narrower than 900 pixels.
- **Line by line** puts each translation under its passage.
- For a book without a translation, passage help can translate on the device when the browser supports it.

**Explain in depth** asks for an AI explanation when [AI assistance](../platform/ai.md) is available. If that fails, the local breakdown remains.

## Read-aloud

The reader can hear one word, one passage, or the whole page, with the current passage highlighted. Speech uses the browser's voices and prefers those installed on the device.

## Recall prompts

**Quick checks.** Turning forward can bring up one multiple-choice question about a due word on the new page, or failing that a word saved earlier in the same book. Opening a chapter can bring up one warm-up question. Gentle mode, the default, checks every other page turn. Active mode checks every turn. Each word is asked once per sitting, and the check can be skipped.

**Recall before revealing.** Tapping a saved word more than a minute after saving or reviewing it asks whether the reader remembers it. The answer counts toward the review schedule, and a reader who guessed wrong can say so.

Both can be turned off in Settings. **Finish chapter** leads to the [chapter check](vocabulary.md#chapter-check).

## Keyboard

Arrow keys turn pages, or move between words when a word has focus. T toggles the translation, S saves the open word, and Escape closes panels.

Source: `src/screens/Reader.tsx`, `src/app/WordCard.tsx`, `src/core/paginate.ts`.
