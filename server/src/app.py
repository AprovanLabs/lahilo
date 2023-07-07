import logging
import os
from typing import Optional, List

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
from session import Session, SessionService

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

dynamodb_client = boto3.client("dynamodb")

document_service = DocumentService(document_reader=document_reader)
session_service = SessionService(
    dynamodb_client,
    table_name=os.getenv("SESSION_TABLE"),
)


logging.info("Starting API")
app = FastAPI(docs_url="/openapi")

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


class DocumentResponse(BaseModel):
    original: str
    translated: Optional[str]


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


@app.get("/definitions/{word}")
async def get_definition(
    word: str,
    request: Request,
) -> str:
    dictionary = dictionary_factory.get(
        from_lang=request.query_params.get("fromLang"),
        to_lang=request.query_params.get("toLang"),
    )

    return dictionary.translate(word)


GetDefinitionsRequest = List[str]


@app.put("/definitions")
async def get_definitions(request: GetDefinitionsRequest) -> str:
    dictionary = dictionary_factory.get(
        from_lang=request.query_params.get("fromLang"),
        to_lang=request.query_params.get("toLang"),
    )

    definitions = [dictionary.translate(w) for w in request]

    return [d.dict(by_alias=True) for d in definitions if d is not None]


@app.post("/sessions/{sub}/start")
async def start_session(sub: str):
    return session_service.get_start_session(sub)


@app.get("/sessions/{sub}/latest")
async def get_latest_session(
    sub: str,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
):
    return session_service.get_latest_session(
        sub,
        from_lang=from_lang,
        to_lang=to_lang,
    )


@app.get("/sessions/{sub}/documents/{document_id}")
async def get_session(
    sub: str,
    document_id: str,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> Session:
    return session_service.get_session(
        sub,
        document_id,
        from_lang=from_lang,
        to_lang=to_lang,
    )


@app.post("/sessions/{sub}")
async def update_session(sub: str, session: Session) -> str:
    return session_service.update_session(sub, session)


handler = Mangum(app, lifespan="off")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=5000)
