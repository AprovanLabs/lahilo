---
title: Lahilo knowledge base
summary: What Lahilo is and the order to read its documentation in.
tags: [lahilo]
---

# Lahilo knowledge base

Lahilo is a reading app for learning a language by reading books in it. A reader moves through a book one short page at a time, taps any word to see its meaning, saves words to a vocabulary list, and can flip to the same chapter in a language they already know. The library is built from public-domain books whose chapters have been matched across editions in different languages. Lahilo runs on the web and as a mobile app, and it remembers each signed-in reader's place and saved words.

These pages describe the product as the code in the AprovanLabs/lahilo repository defines it at commit [dc4809ee03bb1813a10c751e83361583a1a8674c](https://github.com/AprovanLabs/lahilo/tree/dc4809ee03bb1813a10c751e83361583a1a8674c). Anything inferred from the code is marked as inferred.

![The Explore screen, the reader, and a word lookup in Lahilo](spec/screenshots/overview.png)

*Screenshot of the app running locally with sample data.*

To try the app here, open the [demos](demos.md). For ideas about where it could go, see [concepts](design/concepts.md).

## Reading order

1. [Overview](spec/overview.md)
2. Features
   - [Exploring books](spec/features/explore.md)
   - [Reading](spec/features/reader.md)
   - [Vocabulary](spec/features/vocabulary.md)
   - [Organizations](spec/features/organizations.md)
   - [Accounts and onboarding](spec/features/accounts-and-onboarding.md)
3. [Demos](demos.md)
4. [Architecture](spec/architecture.md) and its [diagram](spec/architecture.excalidraw)
5. Platform
   - [API](spec/platform/api.md)
   - [Data](spec/platform/data.md)
   - [Authentication](spec/platform/auth.md)
   - [Translation and dictionaries](spec/platform/translation.md)
   - [Content import](spec/platform/content-import.md)
   - [Deployment](spec/platform/deployment.md)
6. Schemas
   - [Document](spec/schema/document.schema.json)
   - [Definition](spec/schema/definition.schema.json)
   - [Reading session](spec/schema/session.schema.json)
   - [Organization](spec/schema/organization.schema.json)
7. [Reviews](spec/reviews.md) and the claims they cover
   - [Exploring claims](spec/features/explore.claims.json)
   - [Reading claims](spec/features/reader.claims.json)
   - [Vocabulary claims](spec/features/vocabulary.claims.json)
   - [Translation claims](spec/platform/translation.claims.json)
8. [Design](design/design.md) and [concepts](design/concepts.md)
9. [Sources](spec/sources.md)
10. [Gaps](spec/gaps.md)
