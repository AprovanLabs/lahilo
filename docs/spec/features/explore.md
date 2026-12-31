---
title: Exploring books
summary: How readers choose languages, browse the library, and resume books.
tags: [lahilo]
---

# Exploring books

The Explore screen is the app's home. The library icon at the top left of every main screen leads back to it.

![The Explore screen for a signed-in reader and for a visitor](../screenshots/explore.png)

*Screenshot of the app running locally with sample data.*

## Try it

This demo applies the catalog rules below to a made-up library.

::Embed{of="projects/lahilo/demos/explore-demo.tsx"}

The interactive demo runs in Workspace. Its source is [explore-demo.tsx](../../demos/explore-demo.tsx).

## What a person can do

A reader picks an original language and a translation language, or swaps the two with the button between them.

A reader filters the library with two tabs, "Beginner" and "Intermediate/Advanced".

A reader moves through the library with previous and next arrows and opens a book by tapping it.

A signed-in reader sees the books they have started under "Continue reading" and the [organizations](organizations.md) they belong to above the language picker.

## Rules

The languages offered are English, Spanish, and French. Each picker hides the language chosen in the other, so any two different languages can be paired.

The screen starts with Spanish as the original and English as the translation. If the reader has a saved session, it switches to the languages of the most recent one.

Signed-in readers browse all public collections. Visitors browse only the demo collection.

For signed-in readers, the library holds books written in the original language that either have a translation in the chosen language or have exactly one translation in any language.

"Beginner" shows only books rated at the lowest of three difficulty levels. "Intermediate/Advanced" applies no filter, so it shows every book, including beginner books and books with no rating. No filter applies until a tab is chosen.

The library loads ten books at a time. An arrow is disabled when there is no page in that direction.

"Continue reading" lists every session the reader has in the chosen language pair. Books in that list are left out of the library below it, and a book appears only once.

Within each list, the most recently read book comes first, followed by books that have a translation in the chosen language.

Each entry shows the title, the author, and a tag for the translation language. The tag is green when that translation exists and gray when it does not. The most recent book also carries a "Currently Reading" tag, and a book from an organization carries the organization's name.

Opening a book carries the chosen language pair into the [reader](reader.md).

When a signed-in reader with no saved session opens a book, the reading tutorial appears first and then continues to the book.

## Edge cases

The picker allows pairs that have no dictionary, such as English to French or Spanish to French. Books can still open, but word lookups fail.

For visitors, the translation language and the difficulty tabs do not narrow the list. Only the original language does.

A page can show fewer than ten books when some of them are already under "Continue reading".

If the library search fails on the server, the list comes back empty and no error is shown.

An empty library shows the heading and tabs with no message.

The app keeps loaded lists in memory until the page is reloaded, so a newly started book may not appear under "Continue reading" right away. This is inferred from how the app caches data.

The list can label a reader's own books "My Library", but nothing in the app creates or requests such books.
