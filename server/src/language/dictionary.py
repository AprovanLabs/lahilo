import logging
from typing import List, Any, Optional, Tuple
from collections import OrderedDict
from pydantic import BaseModel, Field
from pathlib import Path
import re
import pickle
from functools import lru_cache

from .lemmatizer import Lemmatizer
from util import clean, is_basic


def ascii_sort_key(s: str):
    ascii_value = 0
    for i, c in enumerate(s):
        ascii_value += ord(c) / (100**i)

    return ascii_value


class Definition(BaseModel, allow_population_by_field_name=True):
    lemma: str
    word: str
    words: List[str]
    definition: str
    part_of_speech: str = Field(alias="partOfSpeech")
    more: Optional[str]
    ie: Optional[str]


class LangDict(BaseModel, allow_population_by_field_name=True):
    from_lang: str = Field(alias="fromLang")
    to_lang: str = Field(alias="toLange")
    entries: Any


class Dictionary:
    def __init__(
        self, from_lang: str, to_lang: str, *, dict_path: str = "../resources"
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
        return (
            Path(__file__).parent.absolute()
            / f"{self._dict_path}/{self._from_lang}/{self._to_lang}/lang_dict.pickle"
        )

    def _load_lang_dict(self):
        try:
            with open(
                self._serialize_path(),
                "rb",
            ) as f:
                return pickle.loads(f.read())
        except Exception:
            return None

    def dump(self):
        output = self._serialize_path()
        output.parent.mkdir(exist_ok=True, parents=True)

        with open(
            output,
            "wb+",
        ) as f:
            f.write(pickle.dumps(self.lang_dict))

    @property
    def lang_dict(self) -> LangDict:
        return self._lang_dict

    def parse_definition(self, line: str) -> Optional[Definition]:
        # word or phrase {part_of_speech} [more] :: definition (ie)
        # word or phrase {part_of_speech} (more) :: definition (ie)
        pattern = r"(?P<word>[^\{]+)\{(?P<part_of_speech>[^\}]*)\}[^\[\:\(]*(?P<more>[\(\[]*[\[\(][^\]\)]*[\]\)])?[\s\:]*(?P<definition>[^\(]*)\(?(?P<ie>[^\)]*)"

        # Remove additional items between part-of-speach and
        line = re.sub(r"}[^(]*\(", "} (", line)
        line = line.replace("::", "|").replace(":", ",").replace("|", "::")
        matches = re.match(pattern, line)

        try:
            word = matches.group("word")

            word = clean(word)
            lemma = word

            # Not a phrase
            if len(word.split()) == 1:
                lemma = self._lemmatizer.lemmatize(word)

            if lemma == "":
                return None

            part_of_speech = matches.group("part_of_speech")
            more = matches.group("more")
            definition = matches.group("definition")
            ie = matches.group("ie")

            if part_of_speech in ["suffix", "prefix", "letter", "symbol"]:
                return None

            more = None if more is None else more.strip(" []()")
            definition = None if definition is None else definition.strip()
            ie = None if ie is None else ie.strip()

            # Remove items in {}, [], or ()
            cleaned_definition = re.sub("[\{\(\[].*?[\}\)\]]", "", definition)

            words = set(
                [self._lemmatizer.lemmatize(w) for w in cleaned_definition.split()]
            )

            if len(words) > 1:
                words = [w for w in words if not is_basic(w)]
            else:
                words = list(words)

            return Definition(
                lemma=lemma,
                word=word,
                part_of_speech=None
                if part_of_speech is None
                else part_of_speech.strip(),
                more=None if more is None else more.strip(),
                definition=definition,
                words=words,
                ie=ie,
            )

        except Exception as e:
            logging.info(f"Failed to parse line '{line}': {e}")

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

                definition = self.parse_definition(line)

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

        [(w, self.translate(w)) for w in phrase.split()]

        # Try to find a phrase in continuous chunks


class DictionaryFactory:
    def __init__(self, preload: List[Tuple[str, str]] = None):
        if preload is not None:
            for from_lang, to_lang in preload:
                self.get(
                    from_lang=from_lang,
                    to_lang=to_lang,
                ).dump()

    @lru_cache(maxsize=None)
    def get(self, from_lang: str, to_lang: str):
        return Dictionary(
            from_lang=from_lang,
            to_lang=to_lang,
        )
