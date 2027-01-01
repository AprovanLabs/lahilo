---
doc: 1
title: Content
summary: The built-in library, where its texts come from, and how to add a book.
tags: [lahilo]
id: 7d0f62fb2b
---

# Content

## Library

| Title | Author | Level | Languages | English words |
| --- | --- | --- | --- | --- |
| Saturday at the Market | Lahilo | A1 | es, en, fr | 193 |
| Where Is Miko? | Lahilo | A1 | es, en, fr | 163 |
| The Island Lighthouse | Lahilo | A2 | es, en, fr | 236 |
| The Red Bicycle | Lahilo | A2 | es, en, fr | 182 |
| The Last Train | Lahilo | B1 | es, en, fr | 250 |
| The Garden of Words | Lahilo | B2 | es, en, fr | 218 |
| Alice's Adventures in Wonderland | Lewis Carroll | B1 | en, fr | 634 |
| Marianela | Benito Pérez Galdós | B2 | es, en | 473 |
| Treasure Island | Robert Louis Stevenson | B2 | es, en | 301 |
| Around the World in Eighty Days | Jules Verne | B2 | en, fr | 534 |
| Candide | Voltaire | B2 | en, fr | 418 |
| The Odyssey | Homer | C1 | es, en | 412 |
| Don Quixote | Miguel de Cervantes | C1 | es, en | 686 |
| A Christmas Carol | Charles Dickens | C1 | en, fr | 376 |
| The Divine Comedy: Inferno | Dante Alighieri | C1 | es, en | 224 |

The six graded stories were written for this rebuild in all three languages. The nine classics are short excerpts of public-domain works and translations, mostly from Project Gutenberg. Each file names its source, and the app shows it.

*Treasure Island* and *Marianela* were taken read-only from the public part of the legacy catalog. *The Odyssey* and the *Inferno* come from samples in the legacy repository. Every excerpt was realigned passage by passage, because the legacy catalog matched only whole chapters. No organization or user uploads were used.

Every book has a lesson in `content/lessons.json` with key words and questions in each of its languages.

## Source format

```text
@id: market
@level: A1
@cover: market
@names: Lucía Tomás
@title: Sábado en el mercado | Saturday at the Market | Samedi au marché
@blurb: Two friends shop for lunch.

# La lista | The List | La liste

Hoy es sábado y hace sol. | Today is Saturday and it's sunny. | Aujourd'hui, c'est samedi et il fait beau.
```

Columns default to Spanish, English, and French; `@langs` changes them. Classics also set `@author` and `@source`. One line is one aligned passage, and a blank line ends a paragraph.

## Adding a book

1. Add a file to `content/stories` or `content/classics`. A classic's `@source` must begin with "Public domain".
2. Add its lesson to `content/lessons.json`.
3. Run `pnpm test`.

The tests require, in every direction, a lesson in each language, no audit errors or warnings other than long sentences, an estimated level within one band of the stated one, and more than 90 percent coverage from the per-book dictionary. Rare words may need a dictionary rebuild, described in `data/lexicon/ATTRIBUTION.md`.
