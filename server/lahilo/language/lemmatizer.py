from functools import lru_cache

from lahilo.util import clean


LANG_CORPUS_MAP = {
    "es": "es_core_news_sm",
    "en": "en_core_web_sm",
    "fr": "fr_core_news_sm",
}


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
        import spacy

        lang_model = LANG_CORPUS_MAP.get(base_lang, base_lang)
        return spacy.load(lang_model, disable=["parser", "ner"])
