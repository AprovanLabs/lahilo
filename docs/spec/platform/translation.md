---
title: Translation and dictionaries
summary: Where definitions come from, how words are looked up, and how chapters are aligned.
tags: [lahilo]
---

# Translation and dictionaries

Lahilo does no machine translation at runtime. Chapter translations are existing editions aligned during import, and word meanings come from bundled bilingual dictionaries.

## Supported pairs

`SUPPORTED_LANGUAGE_PAIRS` in `server/lahilo/language/dictionary.py` allows `es-es` to `en-us`, `fr-fr` to `en-us`, and `en-us` to `es-es`. `DictionaryFactory` refuses any other pair.

## Dictionary sources

The dictionaries are text files extracted from English Wiktionary in January 2015, licensed under CC BY-SA 3.0 and the GFDL. Each has roughly 50,000 to 60,000 lines in the form `word {part of speech} [label] :: definition (note)`. An English to French file is present but unused.

## Building a dictionary

`WiktionaryDefinition.from_line` parses each line. It skips prefixes, suffixes, letters, symbols, and lines it cannot parse.

Single words are indexed under their lemma. Phrases are indexed as written.

`Lemmatizer` uses the small spaCy models `es_core_news_sm`, `en_core_web_sm`, and `fr_core_news_sm`.

`server/lahilo/prepare.py` downloads those models and writes each dictionary to `resources/<from>/<to>/lang_dict.pickle`. The server loads the pickle when present and otherwise parses the text file.

## Lookup

`Dictionary.translate` lowercases the input and strips punctuation, then looks for an exact key. On a miss it lemmatizes the input and tries again. It returns every definition under the key, in source order, with no regard for context.

## Comparing chapters

`GlossaryComparator.compare` scores how well a passage in one language matches a passage in another.

1. It replaces dictionary entries found in the source passage, longest first, with all of their possible translations. Unknown words stay as they are.
2. It expands each word of the target passage with its lemma.
3. It returns the cosine similarity of the two word sets, counting each word once.

An alternative mode compares embeddings from the multilingual Universal Sentence Encoder. Only title matching in the scraper uses it.

## Aligning chapters

`DocumentParser.match` scores every pair of chapters between two editions. `map_consecutive_similarity` in `server/lahilo/language/similarity.py` then picks the pairs.

It starts from each chapter's best match and favors long runs of consecutive matches. Each chapter is used at most once, and pairs may not cross. When a chapter's best match conflicts, the next best valid one is taken. Chapters with no valid partner stay unmapped.

This demo runs a port of that function on invented scores.

::Embed{of="projects/lahilo/demos/alignment-demo.tsx"}

The interactive demo runs in Workspace. Its source is [alignment-demo.tsx](../../demos/alignment-demo.tsx).

## Unused translation code

`server/lahilo/translation/` holds an experimental two-way word translator and a wrapper around the `translate` package. The API uses neither.
