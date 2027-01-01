---
doc: 1
title: Fast paths first, gated AI second
summary: Why every AI feature has a local counterpart and strict limits.
tags: [lahilo]
id: 492d4311fd
---

# Fast paths first, gated AI second

## Decision

Build a cheap on-device version of every assistive feature. Offer AI only as an extra step the reader requests, behind a server gate that is off by default.

## Why

Most help a reader needs, such as choosing a sense or ranking words, can be computed from a dictionary and an aligned translation instantly. Models are slower, cost money, and can be wrong. Without accounts, an open endpoint would be an open bill.

## Consequences

The app works fully on static hosting. Live use requires an access code, a daily limit, and a budget, and by default accepts only built-in library text, which keeps private text away from the provider and makes caching effective. Audits and lesson drafts matter most for imported text, so an operator can opt in to those two uses. The author confirms every request, input is capped, and answers are not stored on the server. Reader-side help stays limited to built-in books. AI lesson drafts need a person's approval. See [AI assistance](../spec/platform/ai.md).
