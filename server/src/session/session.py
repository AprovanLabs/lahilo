from typing import List, Tuple

from pydantic import BaseModel, Field, Extra


class Session(BaseModel, extra=Extra.allow):
    document_id: str = Field(alias="documentId")
    from_lang: str = Field(alias="fromLang")
    to_lang: str = Field(alias="toLang")
    character_num: int = Field(alias="characterNum")
    vocab: List[Tuple[str, str, int]] = Field(default_factory=list)
