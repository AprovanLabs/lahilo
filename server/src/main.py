import logging
from fastapi import FastAPI, Query
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware

from services import DictionaryFactory, DocumentService
from helpers import DocumentOverview

logging.info("Loading dictionary")
dictionary_factory = DictionaryFactory(preload=[("es-ar", "en-us")])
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


@app.get("/")
async def root():
    return RedirectResponse(url="/healthz")


@app.get("/healthz")
async def root():
    return {"status": "ok"}


@app.get("/docs/{document_id}/overview")
async def get_doc(document_id: str, lang: str) -> DocumentOverview:
    return document_service.get_overview(document_id=document_id, lang=lang)


@app.get("/docs/{document_id}/chapters/{chapter_num}")
async def get_chapter(document_id: str, chapter_num: str, lang: str) -> str:
    return document_service.get_chapter(
        document_id=document_id, lang=lang, chapter_num=chapter_num
    )


@app.get("/definition/{word}")
async def get_definition(
    word: str,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> str:
    dictionary_service = dictionary_factory.get(from_lang=from_lang, to_lang=to_lang)

    return dictionary_service.translate(word)
