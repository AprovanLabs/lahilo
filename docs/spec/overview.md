---
title: Overview
summary: What Lahilo does, who it serves, and the ideas it is built on.
tags: [lahilo]
---

# Overview

![Concept art: a purple ship and a green ship rising from an open book](../design/concepts/concept-two-voyages.jpg)

*Concept art. See more [concepts](../design/concepts.md).*

## The product

Lahilo's tagline is "Learning languages naturally." The app teaches through reading real books in the language being learned.

The reader sees one short page of the book at a time. Tapping a word shows what it means, and a single control switches to the matching chapter in a familiar language.

The tutorial explains the intended habit: save unfamiliar words, try to recall their meaning the next time they appear, and use context or the familiar-language chapter for help.

Lahilo runs in a web browser and is packaged as an Android and an iOS app from the same code. The layout is a single narrow column sized for a phone.

![The Explore screen, the reader, and a word lookup](screenshots/overview.png)

*Screenshot of the app running locally with sample data.* You can also try the [demos](../demos.md).

## Who it serves

The main audience is people learning Spanish, English, or French who can already read one of the others. This is inferred from the languages and dictionaries the app ships.

Visitors without an account can try a small demo library.

Groups such as classes or communities can have a private shelf of books that members join through a shared link. The kinds of groups are inferred; the app only calls them organizations or groups.

An operator gathers books, checks that editions in different languages match, and publishes them. Readers cannot upload books themselves.

## Core ideas

**Language pair.** Every reading session has an original language, which is the language of the book being read, and a translation language, which is the one the reader already knows.

**Supported pairs.** Dictionaries exist for Spanish to English, French to English, and English to Spanish.

**Book.** A book is one work that can exist in several languages. Each edition is plain text divided into numbered chapters.

**Matched chapters.** Translations are existing editions of the same work. Before a book is published, each chapter is paired with the corresponding chapter of the other edition. The app generates no machine translation while someone reads.

**Reading session.** A signed-in reader has one session for each book and language pair. It holds their place and their saved words.

**Vocabulary.** Saved words belong to one reading session. They are highlighted wherever the same word appears in that book, and the app counts how often the reader has seen them.

**Collections.** Every book belongs to a collection. Public collections are open to everyone, and an organization's collection is open only to its members.

## Where to go next

The features are [exploring books](features/explore.md), [reading](features/reader.md), [vocabulary](features/vocabulary.md), [organizations](features/organizations.md), and [accounts and onboarding](features/accounts-and-onboarding.md). [Architecture](architecture.md) explains how the system is put together.
