from typing import List, Optional
import re
import logging

from pydantic import BaseModel, Field

from .lemmatizer import Lemmatizer
from lahilo.util import clean, is_basic


class Definition(BaseModel, allow_population_by_field_name=True):
    lemma: str
    word: str
    words: List[str] = Field(default_factory=list)
    definition: str
    part_of_speech: str = Field(alias="partOfSpeech")
    more: Optional[str]
    ie: Optional[str]

    @classmethod
    def from_line(
        cls,
        line: str,
        lemmatizer: Lemmatizer,
    ) -> Optional["Definition"]:
        raise NotImplementedError()


# word or phrase {part_of_speech} [more] :: definition (ie)
# word or phrase {part_of_speech} (more) :: definition (ie)
context_pattern = r"(?P<word>[^\{]+)\{(?P<part_of_speech>[^\}]*)\}[^\[\:\(]*(?P<more>[\(\[]*[\[\(][^\]\)]*[\]\)])?"
definition_pattern = r"(?P<definition>[^\(]*)\(?(?P<ie>[^\)]*)"


class WiktionaryDefinition(Definition):
    @classmethod
    def from_line(
        cls,
        line: str,
        lemmatizer: Lemmatizer,
    ) -> Optional["Definition"]:
        try:
            # Remove additional items between part-of-speech and definition
            context, definition = [l.strip() for l in line.split("::")]

            context_matches = re.match(context_pattern, context)
            definition_matches = re.match(definition_pattern, definition)

            word = context_matches.group("word")

            word = clean(word)
            lemma = word

            # Not a phrase
            if len(word.split()) == 1:
                lemma = lemmatizer.lemmatize(word)

            if lemma == "":
                return None

            part_of_speech = context_matches.group("part_of_speech")
            more = context_matches.group("more")

            definition = definition_matches.group("definition")
            ie = definition_matches.group("ie")

            if part_of_speech in ["suffix", "prefix", "letter", "symbol"]:
                return None

            more = None if more is None else more.strip(" []()").strip()
            definition = None if definition is None else definition.strip()
            ie = None if ie is None else ie.strip()
            part_of_speech = None if part_of_speech is None else part_of_speech.strip()

            if definition is None or definition == "" and more is not None:
                more, definition = definition, more

            # Remove items in {}, [], or ()
            cleaned_definition = re.sub("[\{\(\[].*?[\}\)\]]", "", definition)

            words = set([lemmatizer.lemmatize(w) for w in cleaned_definition.split()])

            if len(words) > 1:
                words = [w for w in words if not is_basic(w)]
            else:
                words = list(words)

            return Definition(
                lemma=lemma,
                word=word,
                words=words,
                part_of_speech=None if part_of_speech == "" else part_of_speech,
                definition=definition,
                more=None if more == "" else more,
                ie=None if ie == "" else ie,
            )

        except Exception as e:
            logging.info(f"Failed to parse line '{line}': {e}")
