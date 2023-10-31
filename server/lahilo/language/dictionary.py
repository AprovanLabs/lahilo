from typing import List, Any, Optional, Tuple
from collections import OrderedDict
from pydantic import BaseModel, Field
from pathlib import Path
import pickle
from functools import lru_cache

from lahilo.util import clean

from .lemmatizer import Lemmatizer
from .definition import Definition, WiktionaryDefinition


SUPPORTED_LANGUAGE_PAIRS = {
    "es-es": ["en-us"],
    "fr-fr": ["en-us"],
    "en-us": ["es-es"],
}


def ascii_sort_key(s: str):
    ascii_value = 0
    for i, c in enumerate(s):
        ascii_value += ord(c) / (100**i)

    return ascii_value


class LangDict(BaseModel, allow_population_by_field_name=True):
    from_lang: str = Field(alias="fromLang")
    to_lang: str = Field(alias="toLange")
    entries: Any


class Dictionary:
    def __init__(
        self,
        from_lang: str,
        to_lang: str,
        *,
        dict_path: str = Path(__file__).parent.absolute() / "../resources",
    ):
        self._from_lang = from_lang
        self._to_lang = to_lang
        self._dict_path = dict_path

        self._lemmatizer = Lemmatizer(lang=from_lang)

        lang_dict = self._load_lang_dict()
        if lang_dict is None:
            lang_dict = self.load_lang_dict(self._from_lang, self._to_lang)

        self._lang_dict = lang_dict

    def _serialize_path(self):
        return Path(
            f"{self._dict_path}/{self._from_lang}/{self._to_lang}/lang_dict.pickle"
        )

    def _load_lang_dict(self) -> Optional[LangDict]:
        try:
            with open(self._serialize_path(), "rb") as f:
                return LangDict(**pickle.loads(f.read()))
        except Exception as e:
            return None

    def dump(self):
        output = self._serialize_path()
        output.parent.mkdir(exist_ok=True, parents=True)

        with open(output, "wb+") as f:
            f.write(pickle.dumps(self.lang_dict.dict()))

    @property
    def lang_dict(self) -> LangDict:
        return self._lang_dict

    def load_lang_dict(self, from_lang: str, to_lang: str):
        """Load language-to-language dictionary file

        Example:
            viñeta {f} :: bullet (in a list)
            viñeta {f} :: frame, panel (of a comic)
            viñeta {f} :: vignette
        """
        from_lang_base, *_ = from_lang.split("-")
        to_lang_base, *_ = to_lang.split("-")

        entries = dict()
        with open(
            Path(__file__).parent.absolute()
            / f"{self._dict_path}/{from_lang_base}-{to_lang_base}-enwiktionary.txt",
            "r",
        ) as f:
            for line in f.readlines():
                if line[0] == "#":
                    continue

                definition = WiktionaryDefinition.from_line(
                    line,
                    self._lemmatizer,
                )

                if definition is None:
                    continue

                definitions = []
                if definition.lemma in entries:
                    definitions = entries.get(definition.lemma)

                definitions.append(definition)

                entries[definition.lemma] = definitions

        # Order from longest definition to shortest
        ordered_entries = OrderedDict(entries)
        for k in reversed(
            sorted(
                ordered_entries.keys(),
                key=lambda x: len(x) + ascii_sort_key(x) / 100,
            )
        ):
            ordered_entries.move_to_end(k)

        return LangDict(
            from_lang=from_lang,
            to_lang=to_lang,
            entries=ordered_entries,
        )
    
    def lemmatize(self, word: str) -> str:
        return self._lemmatizer.lemmatize(word)

    def translate(self, word: str) -> Definition:
        if word is None:
            return None

        cleaned_word = clean(word)
        translation = self._lang_dict.entries.get(cleaned_word)
        if translation is not None:
            return translation

        lemma = self._lemmatizer.lemmatize(word)
        return self._lang_dict.entries.get(lemma)

    def translate_phrase(self, phrase: str) -> Optional[List[Definition]]:
        if phrase is None:
            return None

        return [self.translate(w) for w in phrase.split()]


class DictionaryFactory:
    def __init__(self, preload: List[Tuple[str, str]] = None):
        if preload is not None:
            for from_lang, to_lang in preload:
                self.get(
                    from_lang=from_lang,
                    to_lang=to_lang,
                )

    @lru_cache(maxsize=None)
    def get(self, from_lang: str, to_lang: str, **kwargs):
        if to_lang not in SUPPORTED_LANGUAGE_PAIRS.get(from_lang, []):
            raise Exception(
                f"Language pair {from_lang} -> {to_lang} not supported",
            )

        return Dictionary(
            from_lang=from_lang,
            to_lang=to_lang,
            **kwargs,
        )
