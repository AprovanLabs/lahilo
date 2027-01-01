---
doc: 1
title: A small, curated library
summary: Why the rebuild ships fifteen short, hand-aligned texts.
tags: [lahilo]
id: 8938a47d23
---

# A small, curated library

## Decision

Ship six new graded stories and nine public-domain excerpts, each aligned by passage and given a lesson, in place of migrating the whole legacy catalog.

## Why

Readers found the old books too advanced ([#39](https://github.com/AprovanLabs/lahilo/issues/39)), and chapter-level alignment was often wrong. Sentence-level help, context-aware lookup, and gap exercises all depend on correct alignment.

## Consequences

Quality is checked by tests on every build, but a committed reader will run out of material. Studio import fills part of that gap. The same aligner and audit are the starting point for bringing over more of the catalog. See [Content](../spec/platform/content.md).
