---
doc: 1
title: Getting started and the library
summary: Onboarding, placement, browsing, and the book page.
tags: [lahilo]
id: fd4cbedef6
---

# Getting started and the library

## Onboarding

On first launch the reader picks a language to learn and a language for translations, then picks a level from A1 to C1.

Readers who are unsure can take a placement check. It shows up to ten words, two for each level, in rising difficulty, and asks for each meaning. It stops after three misses in a row. The reader can accept the suggested level or choose another. The check is a rough vocabulary sample, and the level can be changed later in Settings.

## Library

The home screen leads with one recommended book and the reason it was chosen, next to today's plan and progress toward the daily goal. See [Guidance](guidance.md).

Below that, books are grouped into the reader's own imports, graded stories, and classics. Readers can search by title, author, or description, filter by level, and switch to **My shelf**, which holds books they have opened, saved, or imported. Only books available in the language being learned are listed.

## Book page

- Level, reading time, and an estimate of how many of the words the reader probably knows.
- A chapter list with completion marks and the average quiz score.
- Key words to preview, which can be saved one at a time or all at once.
- Language notes from the lesson.
- Controls to add the book to the shelf, reset progress, or open it in [Studio](studio.md).

The estimate counts a word as known when the reader has learned it in the app, when it is a function word, or when its frequency rank is within 1.5 times the vocabulary size assumed for the reader's level.

Source: `src/screens/Welcome.tsx`, `Library.tsx`, `BookPage.tsx`.
