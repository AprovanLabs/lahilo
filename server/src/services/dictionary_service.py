import logging
from typing import List, Any, Optional, Tuple
from pydantic import BaseModel, Field
from pathlib import Path
import re
import pickle

from helpers import Lemmatizer
from util import clean, is_basic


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


class DictionaryService:
    def __init__(self, from_lang: str, to_lang: str):
        self._from_lang = from_lang
        self._to_lang = to_lang

        self._lemmatizer = Lemmatizer(lang=from_lang)

        lang_dict = self._load_lang_dict()
        if lang_dict is None:
            lang_dict = self.load_lang_dict(self._from_lang, self._to_lang)

        self._lang_dict = lang_dict

    def _serialize_path(self):
        return (
            Path(__file__).parent.absolute()
            / f"../resources/{self._from_lang}/{self._to_lang}/lang_dict.pickle"
        )

    def _load_lang_dict(self):
        try:
            with open(
                self._serialize_path(),
                "rb",
            ) as f:
                return pickle.loads(f.read())
        except Exception as e:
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

    def parse_definition(self, line: str) -> Definition:
        # word {part_of_speech} [more] :: definition (ie)
        pattern = r"(?P<word>[^\{]+)\{(?P<part_of_speech>[^\}]*)\}[^\[\:]*(?P<more>[\[]*\[[^\]]*\])?[\s\:]*(?P<definition>[^\(]*)\(?(?P<ie>[^\)]*)"

        matches = re.match(pattern, line)

        try:
            word = matches.group("word")
            part_of_speech = matches.group("part_of_speech")
            more = matches.group("more")
            definition = matches.group("definition")
            ie = matches.group("ie")

            more = None if more is None else more.strip(" []")
            definition = None if definition is None else definition.strip()
            ie = None if ie is None else ie.strip()

            words = set(
                [
                    self._lemmatizer.lemmatize(w)
                    for w in [
                        *(definition or "").split(" "),
                        *(ie or "").split(" "),
                    ]
                ]
            )

            if len(words) > 1:
                words = [w for w in words if not is_basic(w)]
            else:
                words = list(words)

            word = clean(word)
            lemma = self._lemmatizer.lemmatize(word)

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
            / f"../resources/{from_lang_base}-{to_lang_base}-enwiktionary.txt",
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

        return LangDict(from_lang=from_lang, to_lang=to_lang, entries=entries)

    def translate(self, word: str) -> Optional[Definition]:
        if word is None:
            return None

        lemma = self._lemmatizer.lemmatize(word)

        return self._lang_dict.entries.get(lemma)

    def translate_section(self, section: str) -> List[Definition]:
        lemmatizer = Lemmatizer(self._from_lang)
        dictionary_service = DictionaryService(
            from_lang=self._from_lang, to_lang=self._to_lang
        )

        translations = [
            (word, dictionary_service.translate(word)) for word in section.split(" ")
        ]

        lemmas = []
        for word, translation in translations:
            if translation is None:
                lemmas.append(clean(word))
                continue

            for definition in translation:
                for word in definition.words:
                    lemmas.append(lemmatizer.lemmatize(word))

        return lemmas

    def define(self, word: str) -> Optional[List[Definition]]:
        return self.translate(word)


class DictionaryFactory:
    def __init__(self, preload: List[Tuple[str, str]] = None):
        self._dictionary_services = dict()

        if preload is not None:
            for from_lang, to_lang in preload:
                self._dictionary_services.get(
                    DictionaryFactory._key(from_lang=from_lang, to_lang=to_lang)
                )

    @classmethod
    def _key(cls, *, from_lang: str, to_lang: str):
        return f"{from_lang}:{to_lang}"

    def get(self, *, from_lang: str, to_lang: str):
        dictionary_service = self._dictionary_services.get(
            DictionaryFactory._key(from_lang=from_lang, to_lang=to_lang)
        )

        if dictionary_service is None:
            dictionary_service = DictionaryService(from_lang=from_lang, to_lang=to_lang)
            self._dictionary_services.update(
                {
                    DictionaryFactory._key(
                        from_lang=from_lang, to_lang=to_lang
                    ): dictionary_service
                }
            )

        return dictionary_service
