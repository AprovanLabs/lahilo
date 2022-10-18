from typing import List, Any, Optional, Tuple
from pydantic import BaseModel, Field
from pathlib import Path


class Definition(BaseModel, allow_population_by_field_name=True):
    definition: str
    part_of_speech: str = Field(alias="partOfSpeech")
    words: List[str]


class LangDict(BaseModel, allow_population_by_field_name=True):
    from_lang: str = Field(alias="fromLang")
    to_lang: str = Field(alias="toLange")
    entries: Any


class DictionaryService:
    def __init__(self, *, from_lang, to_lang):
        self._from_lang = from_lang
        self._to_lang = to_lang

        self._lang_dict = DictionaryService.load_lang_dict(
            self._from_lang,
            self._to_lang
        )

    @classmethod
    def load_lang_dict(cls, from_lang: str, to_lang: str):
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
                Path(__file__).parent.absolute() / f"../resources/{from_lang_base}-{to_lang_base}-enwiktionary.txt", "r") as f:
            for line in f.readlines():
                if line[0] == "#":
                    continue

                word, *rest = line.split(" {")
                part_of_speech, *definition = "".join(rest).split("} ")

                word = str(word)
                part_of_speech = part_of_speech.strip("{}")
                definition = " ".join(definition).strip()

                words = set(definition.split(" "))

                definitions = []
                if word in entries:
                    definitions = entries.get(word)

                definitions.append(Definition(
                    part_of_speech=part_of_speech,
                    definition=definition,
                    words=words
                ))

                entries.update({
                    word: definitions
                })

        return LangDict(
            from_lang=from_lang,
            to_lang=to_lang,
            entries=entries
        )

    def translate(self, word: str) -> Optional[Definition]:
        return self._lang_dict.entries.get(word)

    def define(self, word: str) -> Optional[str]:
        word = word.lower()

        definitions = self.translate(word)

        # Try to get with 's'
        if definitions is None:
            definitions = self.translate(word.trim("s"))

        if definitions is None:
            return ""

        return '\n'.join([
            f"({definition.part_of_speech}) {definition.definition}"
            for definition in definitions
        ])


class DictionaryFactory:
    def __init__(self, preload: List[Tuple[str, str]] = None):
        self._dictionary_services = dict()

        if preload is not None:
            for from_lang, to_lang in preload:
                self._dictionary_services.get(
                    DictionaryFactory._key(from_lang=from_lang, to_lang=to_lang))

    @classmethod
    def _key(cls, *, from_lang: str, to_lang: str):
        return f"{from_lang}:{to_lang}"

    def get(self, *, from_lang: str, to_lang: str):
        dictionary_service = self._dictionary_services.get(
            DictionaryFactory._key(from_lang=from_lang, to_lang=to_lang))

        if dictionary_service is None:
            dictionary_service = DictionaryService(
                from_lang=from_lang, to_lang=to_lang)
            self._dictionary_services.update({
                DictionaryFactory._key(from_lang=from_lang, to_lang=to_lang): dictionary_service
            })

        return dictionary_service
