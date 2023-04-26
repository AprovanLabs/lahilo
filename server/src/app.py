import logging
import os
from typing import Optional

from fastapi import FastAPI, Query, Request
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum
import uvicorn
from pydantic import BaseModel
import boto3

from language import DictionaryFactory
from documents import (
    S3DocumentReader,
    LocalDocumentReader,
    DocumentService,
    DocumentOverview,
)

logging.getLogger().setLevel(logging.INFO)

document_bucket = os.getenv("DOCUMENT_BUCKET")
language_pairs = []
if os.getenv("LANGUAGE_PAIRS"):
    language_pairs = map(
        lambda x: x.split(","),
        os.getenv("LANGUAGE_PAIRS", "").split(";"),
    )

logging.info("Loading dictionaries")
dictionary_factory = DictionaryFactory(preload=language_pairs)

if os.getenv("MODE") == "LOCAL":
    document_reader = LocalDocumentReader()
else:
    bucket = boto3.resource("s3").Bucket(document_bucket)
    document_reader = S3DocumentReader(bucket)


document_service = DocumentService(document_reader=document_reader)

logging.info("Starting API")
app = FastAPI(
    docs_url='/openapi'
)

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


@app.get("/docs")
async def get_docs(
    request: Request,
) -> DocumentOverview:
    return document_service.get_docs(
        lang=request.query_params.get("fromLang"),
        to_lang=request.query_params.get("toLang"),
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
    request: Request,
) -> str:
    dictionary = dictionary_factory.get(
        from_lang=request.query_params.get("fromLang"),
        to_lang=request.query_params.get("toLang"),
    )

    return dictionary.translate(word)


handler = Mangum(app, lifespan="off")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=5000)
