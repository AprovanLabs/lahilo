---
doc: 1
title: Mobile apps that bundle everything
summary: Why the iOS and Android apps wrap the web app and carry all content offline.
tags: [lahilo]
id: 22a13b48bd
---

# Mobile apps that bundle everything

## Decision

Package the web app with Capacitor, ship every book and dictionary inside the app, and keep platform changes in a separate `mobile/` build.

## Why

Learning logic and reader data already run on the device ([Local-first, without accounts](local-first.md)), so a second native codebase would duplicate them. The whole library is a few megabytes, which makes bundling cheaper and more dependable than downloading. A separate build lets the web app and the mobile apps change independently.

## Consequences

The apps work offline from the first launch, collect nothing, and add no load or configuration to the host. New books and fixes reach readers only through store releases, and AI assistance is unavailable. The build swaps in native code by file path, so it fails if that path moves. See [Mobile apps](../spec/platform/mobile.md).
