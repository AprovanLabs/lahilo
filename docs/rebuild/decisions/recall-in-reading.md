---
doc: 1
title: Recall built into reading
summary: Why the app prompts for recall during reading and how far it goes.
tags: [lahilo]
id: bc043228fc
---

# Recall built into reading

## Decision

Prompt for recall at four points: on page turns, when tapping an older saved word, after each chapter, and in scheduled review. Reuse the sentence where the word was met.

## Why

The legacy tutorial asked readers to recall words on their own, and nothing checked whether they did. Retrieving a word from memory, spaced over time and in rising difficulty, is better supported than rereading a definition. An end-of-chapter quiz was also requested ([#33](https://github.com/AprovanLabs/lahilo/issues/33)).

## Consequences

Interruptions can spoil reading, so quick checks are one question, skippable, limited to every other page by default, and can be turned off. Chapter checks are skippable too. Early repeats earn no credit. See [Vocabulary](../spec/features/vocabulary.md).
