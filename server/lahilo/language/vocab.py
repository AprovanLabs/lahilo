from typing import List

from pydantic import BaseModel, Field, Extra

from .definition import Definition


class Word(BaseModel):
    token: str
    clean: str


class Vocab(
    BaseModel,
    extra=Extra.ignore,
    allow_population_by_field_name=True,
):
    word: Word
    lang: str
    character_num: int = Field(alias="characterNum")
    definitions: List[Definition] = Field(default_factory=list)
    num_encounters: int = Field(alias="numEncounters", default=0)
