---
doc: 1
title: Lahilo rebuild
summary: What the rebuilt Lahilo is and where to read about it.
tags: [lahilo]
id: 17491251b9
---

# Lahilo rebuild

The rebuilt Lahilo is a web app for learning Spanish, French, or English by reading. Readers tap any word for its meaning, keep a sentence-aligned translation close, and practice new words in the sentences where they met them. The app asks readers to recall words as they go, and it works without an account or a server.

These pages describe the code at commit [b2ac9ca](https://github.com/AprovanLabs/lahilo/tree/b2ac9ca2173dbb29fefcb8924633dc9f7551b99d), merged in [pull request #42](https://github.com/AprovanLabs/lahilo/pull/42), plus the cleanup and public-site preparation proposed in [pull request #43](https://github.com/AprovanLabs/lahilo/pull/43). The [earlier knowledge base](../README.md) describes the legacy app, whose last commit, [a9d0341](https://github.com/AprovanLabs/lahilo/tree/a9d0341567ac2d4c5042b1d5e16d71db6b02cedf), is tagged `legacy-final`.

![The library, a quick check in the reader, and a word lookup on a phone](spec/screenshots/overview.png)

*The app running locally with sample progress.*

## Reading order

## Reading order

1. [Overview](spec/overview.md)
2. Features
   - [Getting started and the library](spec/features/library.md)
   - [Reading](spec/features/reader.md)
   - [Vocabulary and recall](spec/features/vocabulary.md)
   - [Guidance and progress](spec/features/guidance.md)
   - [Studio](spec/features/studio.md)
3. [Architecture](spec/architecture.md) and its [diagram](spec/architecture.excalidraw)
4. Platform
   - [AI assistance](spec/platform/ai.md)
   - [Dictionaries, voice, and translation](spec/platform/translation.md)
   - [Content](spec/platform/content.md)
   - [Data](spec/platform/data.md)
   - [Deployment](spec/platform/deployment.md)
   - [Mobile apps](spec/platform/mobile.md)
5. [Decisions](decisions/README.md)
6. [Design](design/design.md)
7. [Gaps and deferred work](spec/gaps.md)
