---
doc: 1
title: Dictionaries, voice, and translation
summary: Where word meanings, speech, and machine translation come from.
tags: [lahilo]
id: d8d887a491
---

# Dictionaries, voice, and translation

## Dictionaries

`scripts/build_lexicon.py` compiles six directional dictionaries of about 13,600 to 18,600 headwords each, plus inflection tables and frequency ranks for each language. The compiled files are committed in `data/lexicon`.

- Translations come from Wiktionary extracts (CC BY-SA 3.0 and GFDL).
- Frequencies come from FrequencyWords (CC BY-SA 4.0).
- Inflections come from Lemmatization Lists (ODbL).

`content/core-glossary.txt` supplies hand-checked everyday vocabulary, and `content/sense-overrides.txt` fixes ambiguous words. Other Spanish–French entries are derived through English and are less reliable. Full attribution is in `data/lexicon/ATTRIBUTION.md`.

## Lookup

`src/core/lexicon.ts` maps a form to its headword, then tries language-specific fallbacks such as attached Spanish pronouns, French elision, and archaic English endings, and finally ignores accents. Senses are reordered when their words occur in the aligned translation.

Words with crude or distressing meanings can still be looked up but are never offered as study material or quiz filler.

## Voice

Speech uses the Web Speech API. Voices installed on the device are preferred. If none exists for the language, a browser-provided network voice may be used. Quality depends on the device.

## Machine translation

The browser's built-in Translator API, available in recent desktop Chrome, can translate an import in Studio or a single passage in the reader. Elsewhere those controls are absent or explain what is needed. Built-in books carry translations prepared in advance and never depend on it.
