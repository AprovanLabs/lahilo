from functools import lru_cache

from typing import List
from util import clean


class Lemmatizer:
    def __init__(self, lang: str):
        base_lang, *_ = lang.split("-")
        self._nlp = Lemmatizer.nlp(base_lang)

    def lemmatize(self, word: str) -> str:
        return self._lemmatize(clean(word))

    @lru_cache(maxsize=None)
    def _lemmatize(self, word: str) -> str:
        doc = self._nlp(word)
        return next(iter([token.lemma_ for token in doc]), word)

    @classmethod
    def nlp(cls, base_lang: str):
        lang_model = {"es": "es_core_news_sm", "en": "en_core_web_sm"}.get(
            base_lang, base_lang
        )

        import spacy

        return spacy.load(lang_model, disable=["parser", "ner"])

    @classmethod
    def lemmatize_section(cls, section: str, *, lang: str) -> List[str]:
        lemmatizer = Lemmatizer(lang)
        return [lemmatizer.lemmatize(s) for s in section.split(" ")]
