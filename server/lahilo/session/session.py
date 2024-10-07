from typing import List, Tuple, Union, Optional

from pydantic import BaseModel, Field, Extra

from lahilo.language import Vocab
from lahilo.documents import DocumentOverview

class Session(
    BaseModel,
    extra=Extra.ignore,
    allow_population_by_field_name=True,
):
    document_id: str = Field(alias="documentId")
    from_lang: str = Field(alias="fromLang")
    to_lang: str = Field(alias="toLang")
    character_num: Optional[int] = Field(alias="characterNum")
    vocab: Union[
        List[Tuple[str, str, int, int]],
        List[Tuple[str, str, int]],
        List[Vocab],
    ] = Field(default_factory=list)

class DocumentSession(DocumentOverview, Session):
    pass
