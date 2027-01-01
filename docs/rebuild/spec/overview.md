---
doc: 1
title: Overview
summary: What the rebuilt Lahilo does, who it serves, and the ideas it keeps.
tags: [lahilo]
id: c5f0252d62
---

# Overview

## The product

Lahilo teaches a language through reading. The rebuild keeps the original idea, which is to read real text and remember vocabulary in context, and adds three things around it:

- **Recall while reading.** Quick checks on page turns, a recall prompt before an older saved word is revealed, a check after each chapter, and spaced review.
- **Help at two speeds.** Every assistive feature has a fast answer computed on the device. An optional AI step can go deeper when the reader asks.
- **A way in for beginners.** Short graded stories sit beside excerpts from public-domain classics.

## Who it serves

Learners of Spanish, French, or English at levels A1 through C1 who read one of the other two. All six directions have a dictionary.

Teachers and self-directed readers can import their own text in [Studio](features/studio.md), prepare a lesson, and share it as a file.

## Core ideas

| Idea | Meaning |
| --- | --- |
| Language pair | The language being learned and the language translations appear in. |
| Level | A CEFR band from A1 to C1, attached to both readers and books. |
| Book | One work with text in one or more languages, divided into chapters. |
| Passage | A sentence or short group of sentences with its translation. Alignment happens here. |
| Lesson | Key words, comprehension questions, and language notes for a book. |
| Saved word | A dictionary headword with the sentence it came from and its review schedule. It belongs to the reader across all books. |

## What changed from the legacy app

| Legacy | Rebuild |
| --- | --- |
| Sign-in required for saved progress | No account; data stays in the browser and can be exported |
| Server lookup for each word | Dictionary on the device, with a small per-book copy for the first tap |
| Translation matched per chapter | Translation matched per passage |
| Fixed pages of about 425 characters | Pages sized to the screen and text size, or continuous scrolling |
| Mostly advanced literature | Graded stories from A1 plus classic excerpts |
| Words tied to one reading session | Words shared across books, with spaced review |
| Organizations and private shelves | Reading packs shared as files |
| Serverless API on AWS | Static site with an optional small server |

The reasoning is in [Decisions](../decisions/README.md), and what was left out is in [Gaps](gaps.md).
