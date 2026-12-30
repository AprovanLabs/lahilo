---
title: Reviews
summary: How a person checks the claims made about Lahilo.
tags: [lahilo]
---

# Reviews

Each section is one review step. Claims live in a claims file beside the page they describe, and each names the step that judges it. The existing tests are listed by file in [Sources](sources.md).

## browse-library

Sign in with an account that has no sessions and open Explore. Check the starting languages and the choices in each picker. Page forward and back through the library, try the Beginner tab, then read a book in another language pair and return to Explore.

Claims:

- [features/explore.md#default-languages](features/explore.claims.json): With no saved session, Explore starts with Spanish as the original and English as the translation.
- [features/explore.md#remembers-languages](features/explore.claims.json): With a saved session, Explore starts with the languages of the most recent session.
- [features/explore.md#distinct-languages](features/explore.claims.json): The same language cannot be chosen as both original and translation.
- [features/explore.md#page-size](features/explore.claims.json): The library loads at most ten books per page.
- [features/explore.md#translated-first](features/explore.claims.json): Within a page, books with a translation in the chosen language are listed before books without one.
- [features/explore.md#no-duplicates](features/explore.claims.json): A book under Continue reading does not also appear in the library list.
- [features/explore.md#beginner-filter](features/explore.claims.json): For signed-in readers, the Beginner tab shows only books at the lowest difficulty level.

Existing tests: None.

## visitor-access

Open the app signed out. Check that only demo books are listed. Open one, turn a few pages, and reload.

Claims:

- [features/explore.md#demo-only](features/explore.claims.json): Visitors see only books from the demo collection.
- [features/reader.md#visitor-progress](features/reader.claims.json): A visitor's progress is gone after reloading.

Existing tests: None.

## read-a-book

Open a book that has a translation. Turn pages by swiping, with the arrows, and by typing page numbers, including 0 and a number past the end. Switch to the translation and back. Then open a chapter or book with no translation.

Claims:

- [features/reader.md#page-length](features/reader.claims.json): Each page of original text holds about 425 characters and never splits a word.
- [features/reader.md#swipe-direction](features/reader.claims.json): Swiping left moves to the next page and swiping right moves to the previous page.
- [features/reader.md#page-bounds](features/reader.claims.json): The reader cannot move before the first page or after the last page.
- [features/reader.md#jump-to-page](features/reader.claims.json): Typing a page number and leaving the field opens that page.
- [features/reader.md#translation-toggle](features/reader.claims.json): The language switch shows the whole matching translated chapter and returns to the same page.
- [features/reader.md#no-translation](features/reader.claims.json): The language switch is disabled when the chapter has no matching translation.

Existing tests: None.

## save-words

Open a Spanish book with English translation. Look up a common word and a made-up or rare one. Save two words, check the list order and highlighting, turn past a page containing a saved word, check its count, and remove it.

Claims:

- [features/vocabulary.md#lookup](features/vocabulary.claims.json): Tapping a known word shows its definitions.
- [features/vocabulary.md#unknown-word](features/vocabulary.claims.json): A word without a definition shows 'No definition available' and cannot be saved.
- [features/vocabulary.md#newest-first](features/vocabulary.claims.json): A newly saved word appears at the top of the vocabulary list.
- [features/vocabulary.md#highlight](features/vocabulary.claims.json): Every identical occurrence of a saved word in the book is highlighted.
- [features/vocabulary.md#encounters](features/vocabulary.claims.json): Turning a page raises a saved word's count by its number of occurrences on the page being left.
- [features/vocabulary.md#remove](features/vocabulary.claims.json): Removing a word takes it off the list and clears its highlighting.

Existing tests: The dictionary test for English to Spanish lookups covers the server side of lookup only.

## resume-reading

Sign in, open a book, save a word, and move several pages ahead. Sign out, sign in again on another device, and reopen the book from Continue reading.

Claims:

- [features/reader.md#resume](features/reader.claims.json): A signed-in reader who turns a page and later reopens the book in the same language pair returns to that page.
- [features/vocabulary.md#persist](features/vocabulary.claims.json): A signed-in reader's saved words are still there after reopening the book.

Existing tests: None.

## check-dictionaries

Compare the supported pairs in the server with the claim. Run the dictionary tests, or request definitions for a known word, an inflected form, and an unsupported pair.

Claims:

- [platform/translation.md#supported-pairs](platform/translation.claims.json): Dictionaries are available only for es-es to en-us, fr-fr to en-us, and en-us to es-es.
- [platform/translation.md#parse-entry](platform/translation.claims.json): A dictionary line is split into headword, part of speech, label, definition, and note.
- [platform/translation.md#lemma-fallback](platform/translation.claims.json): When a word has no exact entry, lookup falls back to its lemma.

Existing tests: The three tests for parsing dictionary lines and the test for English to Spanish lookups. Supported pairs have no test.

## check-alignment

Run the comparison tests and inspect a stored chapter mapping for repeated or out-of-order targets.

Claims:

- [platform/translation.md#similarity-order](platform/translation.claims.json): A matching translation scores higher than an unrelated passage.
- [platform/translation.md#one-to-one](platform/translation.claims.json): Each chapter is mapped to at most one chapter of the other edition.
- [platform/translation.md#no-crossing](platform/translation.claims.json): Mapped chapter pairs keep the same order in both editions.

Existing tests: The dictionary comparison test covers scoring order. The other comparison and alignment tests contain placeholder assertions that always fail or only check that a result exists, so they give no assurance.
