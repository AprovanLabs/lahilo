import logging
from fastapi import FastAPI, Query
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware

from services import DictionaryFactory, DocumentService

logging.info("Loading dictionary")
dictionary_factory = DictionaryFactory(preload=[("es-ar", "en-us")])
document_service = DocumentService()

logging.info("Starting API")
app = FastAPI()

origins = ["*"]
# "http://lahilo-web.onrender.com", "https://lahilo-web.onrender.com"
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


@app.get("/books/{book_id}/chapters/{chapter_id}")
async def get_chapter(book_id: str, chapter_id: str, lang: str) -> str:
    return document_service.get_chapter(
        document_id=book_id, lang=lang, chapter_id=chapter_id
    )


@app.get("/definition/{word}")
async def get_definition(
    word: str,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> str:
    dictionary_service = dictionary_factory.get(from_lang=from_lang, to_lang=to_lang)

    return dictionary_service.translate(word)
