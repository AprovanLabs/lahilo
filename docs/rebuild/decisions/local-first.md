---
doc: 1
title: Local-first, without accounts
summary: Why reader data and learning logic live in the browser.
tags: [lahilo]
id: 8afc487414
---

# Local-first, without accounts

## Decision

Store all reader data in the browser behind one storage interface, run learning logic on the device, and keep the server optional.

## Why

The legacy app needed a network call for each lookup and a sign-in to keep progress. Slow loads ([#13](https://github.com/AprovanLabs/lahilo/issues/13)) and a failing first lookup ([#23](https://github.com/AprovanLabs/lahilo/issues/23)) followed from that. Teachers also raised student data safety ([#39](https://github.com/AprovanLabs/lahilo/issues/39)). Keeping data and logic on the device answers all three and makes hosting nearly free.

## Consequences

Readers start immediately and the app collects nothing about them. Imported text reaches an AI provider only if the operator enables that and the author confirms it. Moving between devices takes a backup file, and classrooms have no shared roster. A later sync service can implement the same `Storage` interface. See [Data](../spec/platform/data.md).
