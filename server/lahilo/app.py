import logging
import os
from typing import Optional, List
from itertools import chain

from fastapi import FastAPI, Query, Request
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum
import uvicorn
from pydantic import BaseModel
import boto3

from lahilo.language import DictionaryFactory, Vocab, Word
from lahilo.documents import (
    AwsDocumentReader,
    LocalDocumentReader,
    DocumentService,
    DocumentOverview,
)
from lahilo.session import Session, SessionService
from lahilo.aws.lambda_requests import (
    get_cognito_sub_from_request,
    get_cognito_groups_from_request,
    get_cognito_username_from_request,
)
from lahilo.auth.request_authorizer import RequestAuthorizer
from lahilo.group import OrgService

logging.getLogger().setLevel(logging.INFO)

__version__ = "1.0.0"


document_bucket = os.getenv("DOCUMENT_BUCKET")
language_pairs = []
if os.getenv("LANGUAGE_PAIRS"):
    language_pairs = map(
        lambda x: x.split(","),
        os.getenv("LANGUAGE_PAIRS", "").split(";"),
    )

logging.info("Loading dictionaries")
dictionary_factory = DictionaryFactory(preload=language_pairs)

logging.info("MODE: %s", os.getenv("MODE"))
if os.getenv("MODE") == "LOCAL":
    document_reader = LocalDocumentReader()
else:
    bucket = boto3.resource("s3").Bucket(document_bucket)
    document_reader = AwsDocumentReader(bucket, "documents")

dynamodb_client = boto3.client("dynamodb")

document_service = DocumentService(document_reader=document_reader)
session_service = SessionService(
    dynamodb_client,
    table_name=os.getenv("SESSION_TABLE"),
)

org_service = None
user_pool_id = os.getenv("USER_POOL_ID")

if user_pool_id:
    org_service = OrgService(
        boto3.client("cognito-idp"),
        user_pool_id=user_pool_id,
    )

logging.info(f"Starting API: {__version__}")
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


@app.post("/docs")
async def upload_doc(
    document_id: str,
    request: Request,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> DocumentOverview:
    raise NotImplementedError()


@app.get("/docs/{document_id}/overview")
async def get_doc(
    document_id: str,
    request: Request,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> DocumentOverview:
    RequestAuthorizer.authorize_document_request(
        request,
        document_id=document_id,
    )

    return document_service.get_overview(
        document_id=document_id,
        from_lang=from_lang,
        to_lang=to_lang,
    )


def _get_docs(
    user_id: str,
    groups: List[str],
    group: Optional[str] = None,
    group_id: Optional[str] = None,
    from_lang: Optional[str] = None,
    to_lang: Optional[str] = None,
):
    if group_id is not None:
        return document_service.get_docs(group, group_id, lang=from_lang)

    groups = [("public", None)] + [("orgs", org_id) for org_id in groups]

    group_docs = [
        document_service.get_docs(group, group_id, lang=from_lang) or []
        for group, group_id in groups
    ]
    group_docs = list(chain.from_iterable(
        [d for d in (group_docs or []) if d]))

    if user_id is None:
        return group_docs

    # Get both org and user documents
    try:
        user_docs = document_service.get_docs("users", user_id, lang=from_lang)

        return [
            *(user_docs or []),
            *group_docs,
        ]

    except Exception:
        return group_docs


@app.get("/docs")
async def get_docs(
    request: Request,
    from_lang: Optional[str] = Query(alias="fromLang"),
    to_lang: Optional[str] = Query(alias="toLang"),
    group: Optional[str] = Query(alias="group", default="public"),
) -> List[DocumentOverview]:
    group_id = request.query_params.get("groupId")

    if group == "public" and group_id == "demo":
        return [
            d.dict(by_alias=True, exclude={"index", "license"})
            for d in document_service.get_docs(
                "public",
                "demo",
                lang=from_lang,
            )
        ]

    RequestAuthorizer.authorize_document_request(
        request,
        group=group,
        group_id=group_id,
    )
    groups = get_cognito_groups_from_request(request.scope)
    user_id = get_cognito_sub_from_request(request.scope)

    return [
        d.dict(
            by_alias=True,
            exclude={"index", "license"},
        )
        for d in _get_docs(
            user_id=user_id,
            groups=groups,
            group=group,
            group_id=group_id,
            from_lang=from_lang,
            to_lang=to_lang,
        )
    ]


class DocumentResponse(BaseModel):
    original: str
    translated: Optional[str]


@app.get("/docs/{document_id}/chapters/{chapter_num}")
async def get_chapter(
    document_id: str,
    chapter_num: str,
    request: Request,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> DocumentResponse:
    RequestAuthorizer.authorize_document_request(
        request,
        document_id=document_id,
    )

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
    try:
        dictionary = dictionary_factory.get(
            from_lang=request.query_params.get("fromLang"),
            to_lang=request.query_params.get("toLang"),
        )

        return dictionary.translate(word)
    except Exception as e:
        logging.error(e)
        raise e


GetDefinitionsRequest = List[str]


@app.get("/definitions")
async def get_definitions(
    body: GetDefinitionsRequest,
    request: Request,
) -> str:
    dictionary = dictionary_factory.get(
        from_lang=request.query_params.get("fromLang"),
        to_lang=request.query_params.get("toLang"),
    )

    definitions = [dictionary.translate(w) for w in body]

    return [d.dict(by_alias=True) for d in definitions if d is not None]


@app.get("/users/orgs")
async def get_user_orgs(request: Request):
    return org_service.get_orgs_by_username(
        get_cognito_username_from_request(request.scope)
    )


@app.get("/orgs/{org_id}")
async def get_org(org_id: str):
    return org_service.get_org_by_id(org_id)


@app.post("/orgs/{org_id}/sign-up")
async def sign_up_user_for_org(request: Request):
    return org_service.sign_up_user(
        request.path_params.get("org_id"),
        sub=get_cognito_sub_from_request(request.scope),
        code=request.query_params.get("code"),
    )


@app.get("/users/sessions/latest")
async def get_latest_session(request: Request):
    session = session_service.get_latest_session(
        get_cognito_sub_from_request(request.scope)
    )

    if session is None:
        return None

    return session.dict(by_alias=True, exclude={"vocab"})


@app.get("/users/sessions/documents/{document_id}")
async def get_session(
    document_id: str,
    request: Request,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> Session:
    session = session_service.get_session(
        get_cognito_sub_from_request(request.scope),
        document_id,
        from_lang=from_lang,
        to_lang=to_lang,
    )

    if session is None:
        return session

    vocab = []
    try:
        ds = dictionary_factory.get(from_lang, to_lang)

        vocab = [
            v
            if not isinstance(v, tuple)
            else Vocab(
                lang=to_lang,
                word=Word(
                    token=v[0],
                    clean=v[1],
                ),
                character_num=v[2],
                definitions=ds.translate(v[1]) or [],
            )
            for v in session.vocab
        ]
    except Exception:
        pass

    return {
        **session.dict(by_alias=True, exclude={"vocab"}),
        "vocab": vocab,
    }


@app.post("/users/sessions/documents/{document_id}")
async def start_session(
    document_id: str,
    request: Request,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
):
    return session_service.start_session(
        get_cognito_sub_from_request(request.scope),
        document_id=document_id,
        from_lang=from_lang,
        to_lang=to_lang,
    )


@app.put("/users/sessions/documents/{document_id}")
async def update_session(
    document_id: str,
    request: Request,
    session: Session,
):
    if session.document_id != document_id:
        raise Exception("Cannot update session for a different document")

    return session_service.update_session(
        get_cognito_sub_from_request(
            request.scope,
        ),
        Session(
            **session.dict(by_alias=True, exclude={"vocab"}),
            vocab=[
                v
                if isinstance(v, tuple)
                else (
                    v.word.token,
                    v.word.clean,
                    v.character_num,
                )
                for v in session.vocab
            ],
        ),
    )


handler = Mangum(app, lifespan="off")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=5000)
