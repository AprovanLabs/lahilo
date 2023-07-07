from pydantic import BaseModel, Field


class Session(BaseModel):
    document_id: str = Field(alias="documentId")
    from_lang: str = Field(alias="fromLang")
    to_lang: str = Field(alias="toLang")
    character_num: int = Field(alias="characterNum")
