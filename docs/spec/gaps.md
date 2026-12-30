---
title: Gaps
summary: Unfinished, stale, and contradictory parts of Lahilo, and open questions.
tags: [lahilo]
---

# Gaps

## Unfinished features

Uploading a book is declared in the API but not implemented, and readers have no personal library.

Importing plain text files is not implemented. Only EPUB works.

An admin account type exists in the sign-in setup and the client, but nothing depends on it.

Nothing in the repository assigns difficulty to a book, although the Explore screen filters on it. The importer also appears to drop any difficulty, popularity, license, and subjects supplied with a book. This is inferred from reading the code.

The bulk definition route, a second translation field, a session-start routine, a full-screen helper, and the experimental translators are unused.

A code comment in the reader wonders about adding settings, a review page, or progress.

## Contradictions

The server checks ownership for personal books under one group name, while the client and the storage notes use a different, plural name.

The client lists the supported language pairs but never consults that list, so readers can pick pairs with no dictionary. An English to French dictionary is bundled and disabled.

The catalog includes every book that has exactly one translation, whatever its language. Books with no translation at all are hidden from signed-in readers.

The "Intermediate/Advanced" tab applies no filter.

The reader identifies the book from the query string and ignores the one in the path. The redirect for unknown addresses supplies only the path.

The storage notes describe a separate table for translations that does not exist, and say the bucket holds user uploads.

The only sample metadata file in the repository uses an older location and format than the importer writes.

The default demo book, Don Quixote, is not among the samples in the repository.

The install guide's swipe directions are reversed. The reading tutorial calls the familiar-language view the "original langauge view" in one step and uses "original language" for the other view in the next.

The API reports version 1.0.0, the packages say 0.1.x, and the Android project and its build configuration disagree on the version.

## Likely defects

These are inferred from reading the code and were not confirmed by running the app.

Choosing a chapter can land one page early, and estimated page counts can drift from the actual pages.

The client ignores HTTP errors, so failures look like empty data and a failed organization sign-up looks successful.

The documented import commands omit the flag that starts an import. Two of the partial rerun flags fail on the current code. With downloading on, editions already on disk are skipped.

The scraper does not recognize French, its matching step cannot handle Internet Archive results, and the catalog scrapers may reject fields those services have added since.

Several styling class names have no effect, including the ones meant to hide the page arrows on small screens.

## Stale material

The Render configuration, the sample API requests, and the container compose file refer to older paths or names. The server notes start the app in a way its imports no longer support.

Some tests contain placeholder assertions that cannot pass, and others expect scores from an earlier similarity measure. The import and matching code needs libraries that are not declared.

The manifest points to icon files that are not in the repository, and offline support is present but disabled.

The July 2025 iOS screenshots show a different reader, with two controls and an "Aa" icon, than the code in the repository produces.

## What these pages leave out

These pages were written from the source code. The app and its tests were not run, and the live service and its catalog were not inspected. The native mobile projects, the research notebooks, the book texts, and most images were only skimmed.

## Open questions

Is the hosted service still running, and which books does it hold?

How are difficulty ratings and organization books produced today?

Was English to French left out on purpose?

Should saved vocabulary be shared across books?

Is there a newer version of the client elsewhere that matches the iOS screenshots?
