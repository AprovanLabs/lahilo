---
title: Reading
summary: How the reader pages through a book, switches to the translation, and keeps progress.
tags: [lahilo]
---

# Reading

The reader shows a book's title and the current page number at the top, the text in the middle, and three controls at the bottom: vocabulary, the chapter list, and the language switch.

![A page in the reader and the chapter list](../screenshots/reader.png)

*Screenshot of the app running locally with sample data.*

## Try it

::Embed{of="projects/lahilo/demos/reader-demo.tsx"}

The interactive demo runs in Workspace. Its source is [reader-demo.tsx](../../demos/reader-demo.tsx).

## What a person can do

A reader turns pages by swiping or dragging sideways, or with the arrows beside the page. Moving left goes forward and moving right goes back.

A reader jumps to a page by typing its number and leaving the field.

A reader opens the chapter list from the middle control and picks a chapter to go to.

A reader taps a word to look it up. See [Vocabulary](vocabulary.md).

A reader uses the right control to switch between the original and the translation.

## Pages

A page holds about 425 characters of whole words. The size is the same on every screen.

Page numbers run through the whole book, and each chapter starts on a new page.

The original text is shown as one continuous paragraph, without the chapter's line breaks.

A swipe has to travel more than 80 pixels to turn a page.

Going back from the first page does nothing. Going past the last page lands on the last page.

Clearing the page field restores the current number.

## Chapters

The chapter list shows each chapter's title, or "Chapter" and its number when it has none.

Choosing a chapter closes the list and moves to that chapter.

For a book from an organization, the organization's banner appears above the list.

## Translation view

This section describes how the translation view is built to work. In the current code its text area collapses and shows nothing. See [Gaps](../gaps.md).

The translation view shows the whole matching chapter as one scrolling column, with its paragraphs kept and the text dimmed. A "Translation View" label sits above it.

The language switch shows both languages. The active one is in front and in color, purple for the original and green for the translation.

The switch is disabled when the current chapter has no matching translated chapter.

Swiping and the arrows do not turn pages in the translation view, and words there cannot be tapped.

Switching to the translation closes any open definition. Switching back returns to the same page.

The reader always opens in the original language.

## Progress

A signed-in reader's place is saved each time they turn a page or type a page number.

Progress is stored as a position in characters from the start of the book.

Reopening a book in the same language pair returns to the saved page. A book opened for the first time starts on page one.

The same book read in a different language pair has separate progress.

Visitors can read and turn pages, and their place lasts only until they leave or reload.

## Edge cases

Choosing a chapter from the list does not save the new place until the reader turns a page.

Choosing a chapter after the first can land on the last page of the chapter before it. This is inferred from how the jump is calculated.

The number of pages in a chapter is estimated from its total length, while the pages themselves are filled word by word. The last page of a chapter can therefore be blank, or some final words can be left out. This is inferred from the two calculations.

A long title is cut off with an ellipsis.

While a book or chapter loads, gray placeholder bars pulse in its place. If the book cannot be loaded, the reader shows "Failed to load document".

The reader takes the book and languages from the query part of the link. A visitor who opens a link without them gets the first volume of Don Quixote in Spanish with English translation.

A signed-in reader who opens a link without those details sees a loading spinner indefinitely. An unknown address sends a signed-in reader to such a link for their latest book. This is inferred from the routing code.

There is no end-of-book screen, progress percentage, or setting for text size.
