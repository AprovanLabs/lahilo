from collections import defaultdict
from helpers.lemmatizer import Lemmatizer
from services.dictionary_service import LangDict

from typing import Optional


class BiDirectionalTranslationService:
    def __init__(
        self,
        edges,
        from_lang: str,
        to_lang: str,
        *,
        from_lemmatizer: Optional[Lemmatizer] = None,
        to_lemmatizer: Optional[Lemmatizer] = None,
    ):
        self._edges = edges

        self._from_lang = from_lang
        self._to_lang = to_lang

        self._from_lemmatizer = from_lemmatizer or Lemmatizer(lang=from_lang)
        self._to_lemmatizer = to_lemmatizer or Lemmatizer(lang=to_lang)

        self._setup()

    def _setup(self):
        from_to = defaultdict(lambda: [])
        to_from = defaultdict(lambda: [])

        for item in self._edges:
            k, v = item.split(":")
            from_to[k] = from_to[k] + [v]
            to_from[v] = to_from[v] + [k]

        self._translation_dicts = {
            self._from_lang: dict(to_from),
            self._to_lang: dict(from_to),
        }

    def translate(self, s: str, lang: str):
        translation_dict = self._translation_dicts.get(lang)

        lemmatizer = None
        if lang == self._from_lang:
            lemmatizer = self._to_lemmatizer
        else:
            lemmatizer = self._from_lemmatizer

        return " ".join(
            [
                " ".join(translation_dict.get(lemmatizer.lemmatize(t), []))
                for t in s.split()
            ]
        )


class BiDirectionalTranslationServiceBuilder:
    def __init__(self):
        self._edges = defaultdict(lambda: 0)
        self._min_significance = 2

        self._from_lang = None
        self._to_lang = None

    def _add(self, d: LangDict, id):
        for word, definitions in d.entries.items():
            for definition in definitions:
                for wd in definition.words:
                    self._edges[id(word, wd)] = self._edges[id(word, wd)] + 1

        return self

    def from_lang(self, lang):
        self._from_lang = lang
        self._from_lang_lemmatizer = Lemmatizer(self._from_lang)
        return self

    def to_lang(self, lang):
        self._to_lang = lang
        self._to_lang_lemmatizer = Lemmatizer(self._to_lang)
        return self

    def _key_from(self, w, wd):
        key_w = self._from_lang_lemmatizer.lemmatize(w)
        key_wd = self._to_lang_lemmatizer.lemmatize(wd)

        return f"{key_w}:{key_wd}"

    def _key_to(self, w, wd):
        key_w = self._from_lang_lemmatizer.lemmatize(w)
        key_wd = self._to_lang_lemmatizer.lemmatize(wd)

        return f"{key_wd}:{key_w}"

    def dicts(self, d1, d2):
        if self._from_lang is None or self._to_lang is None:
            raise Exception("Must set from_lang and to_lang first")

        # Lemmatized
        self._add(d1, lambda w, wd: self._key_from(w, wd))
        self._add(d2, lambda w, wd: self._key_to(w, wd))

        return self

    def limit(self, significance):
        self._min_significance = significance
        return self

    def build(self):
        significant_edges = [
            k for k, v in self._edges.items() if v >= self._min_significance
        ]

        return BiDirectionalTranslationService(
            significant_edges,
            from_lang=self._from_lang,
            to_lang=self._to_lang,
            from_lemmatizer=self._from_lang_lemmatizer,
            to_lemmatizer=self._to_lang_lemmatizer,
        )
