---
title: Vocabulary
summary: How readers look up words, save them, and track how often they see them.
tags: [lahilo]
---

# Vocabulary

![Looking up a word and the list of saved words](../screenshots/vocabulary.png)

*Screenshot of the app running locally with sample data.*

## Try it

::Embed{of="projects/lahilo/demos/reader-demo.tsx"}

The interactive demo runs in Workspace. Its source is [reader-demo.tsx](../../demos/reader-demo.tsx).

## What a person can do

A reader taps any word on the page to see its definitions in a card below it.

A reader saves the word with the plus button above the card.

A reader opens the list of saved words from the left control, which shows how many there are, and removes a word with its "Remove" button.

## Looking up a word

Punctuation around the word is dropped and the word is lowercased before lookup.

The dictionary tries the word as written first. If that finds nothing, it tries the word's base form, so an inflected verb can find its infinitive.

Each definition shows its part of speech in gray, then the meaning, any clarifying note, and any usage label in parentheses.

The card scrolls when the definitions are long. Tapping anywhere on the card closes it.

## Saving words

Only a word with at least one definition can be saved. The plus button is disabled otherwise and hidden for a word already saved.

A newly saved word goes to the top of the list and starts with one sighting.

The same word is saved only once per reading session.

Every occurrence of a saved word in the book is highlighted in green. Tapping it reopens its definitions and shows "Seen N times".

Words match by their exact written form, including capitals and attached punctuation. Saving "casa" does not highlight "Casa" or "casa,".

Each time the reader turns a page, every saved word's count goes up by the number of times it appears on the page being left. Here the match ignores capitals and surrounding punctuation.

Saved words belong to one book and language pair. Signed-in readers keep them across visits. Visitors keep them only until they leave or reload.

## Edge cases

When the dictionary has no entry, the lookup fails, or the language pair is unsupported, the card says "No definition available".

Turning back and forth over the same page counts its words again each time. Trying to go back from the first page also counts them. This follows from the counting being tied to the page-turn action.

Definitions are not stored with saved words. They are looked up again when the book is reopened.

Only single words can be looked up, even though the dictionaries contain some phrases.

An empty list says "No vocab words added". Before the first word is saved in a new session, the vocabulary control opens nothing.

The list has no search, sorting, quizzes, or review schedule.
