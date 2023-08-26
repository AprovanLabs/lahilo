from .dictionary import LangDict, Dictionary, DictionaryFactory
from .definition import Definition
from .glossary_comparator import GlossaryComparator
from .lemmatizer import Lemmatizer
from .vocab import Vocab, Word

SUPPORTED_LANGUAGE_PAIRS = {
    "en-us": ["es-es"],
    "es-es": ["en-us"],
    "fr-fr": ["en-us"],
}
SPACY_LANGUAGE_PACKS = [
    "es_core_news_sm",
    "en_core_web_sm",
    "fr_core_news_sm",
]


__all__ = [
    "LangDict",
    "Definition",
    "Dictionary",
    "DictionaryFactory",
    "GlossaryComparator",
    "Lemmatizer",
    "Vocab",
    "Word",
    "SUPPORTED_LANGUAGE_PAIRS",
    "SPACY_LANGUAGE_PACKS",
]
