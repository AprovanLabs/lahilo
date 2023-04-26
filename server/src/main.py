import logging
import os
from typing import Optional
from fastapi import FastAPI, Query
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum

from pydantic import BaseModel

from services import DictionaryFactory, DocumentService, DocumentOverview

logging.info("Loading dictionary")
language_pairs = map(
    lambda x: x.split(","),
    os.getenv("LANGUAGE_PAIRS").split(";"),
)

dictionary_factory = DictionaryFactory(preload=language_pairs)
document_service = DocumentService()

logging.info("Starting API")
app = FastAPI()

origins = ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DocumentResponse(BaseModel):
    original: str
    translated: Optional[str]


@app.get("/")
async def root():
    return RedirectResponse(url="/healthz")


@app.get("/healthz")
async def health():
    return {"status": "ok"}


@app.get("/docs/{document_id}/overview")
async def get_doc(
    document_id: str,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> DocumentOverview:
    return document_service.get_overview(
        document_id=document_id,
        from_lang=from_lang,
        to_lang=to_lang,
    )


@app.get("/docs/{document_id}/chapters/{chapter_num}")
async def get_chapter(
    document_id: str,
    chapter_num: str,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> DocumentResponse:
    original_chapter, translated_chapter = document_service.get_chapter(
        document_id=document_id,
        from_lang=from_lang,
        to_lang=to_lang,
        chapter_num=chapter_num,
    )

    return DocumentResponse(
        original=original_chapter,
        translated=translated_chapter,
    )


@app.get("/definition/{word}")
async def get_definition(
    word: str,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> str:
    dictionary_service = dictionary_factory.get(
        from_lang=from_lang,
        to_lang=to_lang,
    )

    return dictionary_service.translate(word)


handler = Mangum(app, lifespan="off")
