import logging
import os
from typing import Optional, List

from fastapi import FastAPI, Query, Request, Response
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum
import uvicorn
from pydantic import BaseModel, Field, parse_obj_as
import boto3

from lahilo.language import DictionaryFactory, Vocab, Word
from lahilo.documents import (
    AwsDocumentReader,
    DocumentService,
    DocumentOverview,
    Translation,
)
from lahilo.session import Session, SessionService, DocumentSession
from lahilo.auth import CurrentUserService, LocalCurrentUserService
from lahilo.aws import AthenaClient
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

athena_client = AthenaClient(
    os.getenv("ATHENA_DATABASE"),
    os.getenv("ATHENA_WORKGROUP"),
    os.getenv("ATHENA_OUTPUT_LOCATION"),
)
bucket = boto3.resource("s3").Bucket(document_bucket)
document_reader = AwsDocumentReader(
    bucket,
    athena_client,
    s3_prefix="documents",
)
current_user_service = CurrentUserService()

if os.getenv("MODE") == "LOCAL":
    current_user_service = LocalCurrentUserService()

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


CURSOR_HEADER_NAME = "X-Cursor"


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
    user = current_user_service.get_current_user_from_request(request)
    current_user_service.authorize_document_request(
        user,
        document_id=document_id,
    )

    return document_service.get_overview(
        document_id=document_id,
        from_lang=from_lang,
        to_lang=to_lang,
    )


@app.get("/docs")
async def get_docs(
    request: Request,
    response: Response,
    from_lang: Optional[str] = Query(alias="fromLang"),
    to_lang: Optional[str] = Query(alias="toLang"),
    group: Optional[str] = Query(alias="group", default="public"),
    limit: Optional[int] = Query(default=20),
) -> List[DocumentOverview]:
    group_id = request.query_params.get("groupId")
    difficulty = request.query_params.get("difficulty")
    cursor = request.headers.get(CURSOR_HEADER_NAME)

    user = current_user_service.get_current_user_from_request(request)

    if group == "public" and group_id == "demo":
        docs, cursor = document_service.get_docs(
            "public",
            "demo",
            lang=from_lang,
            cursor=cursor,
            limit=limit,
        )

        if cursor:
            response.headers[CURSOR_HEADER_NAME] = cursor
            response.headers["Access-Control-Expose-Headers"] = CURSOR_HEADER_NAME

        return [d.dict(by_alias=True, exclude={"index", "license"}) for d in docs]

    if group or group_id:
        current_user_service.authorize_document_request(
            user,
            group=group,
            group_id=group_id,
        )

    docs, cursor = (
        document_service.get_docs(
            group,
            group_id,
            lang=from_lang,
            cursor=cursor,
            limit=limit,
        )

        if group_id
        else document_service.query(
            groups=[("public", None)],
            from_lang=from_lang,
            to_lang=to_lang,
            cursor=cursor,
            difficulty=difficulty,
            limit=limit,
        )
    )

    if cursor:
        response.headers[CURSOR_HEADER_NAME] = cursor
        response.headers["Access-Control-Expose-Headers"] = CURSOR_HEADER_NAME

    return [d.dict(by_alias=True, exclude={"index", "license"}) for d in docs]


@app.get("/users/sessions")
async def get_user_sessions(request: Request, response: Response) -> List[DocumentSession]:
    from_lang = request.query_params.get("fromLang")
    to_lang = request.query_params.get("toLang")
    user = current_user_service.get_current_user_from_request(request)

    sessions = session_service.get_sessions(
        user_id=user.id,
        from_lang=from_lang,
        to_lang=to_lang,
    )

    return [s.dict(by_alias=True) for s in sessions]


class DocumentResponse(BaseModel):
    original: str
    native_translated: Optional[str] = Field(alias="nativeTranslated")
    translated: Optional[str]


@app.get("/docs/{document_id}/chapters/{chapter_num}")
async def get_chapter(
    document_id: str,
    chapter_num: str,
    request: Request,
    from_lang: str = Query(alias="fromLang"),
    to_lang: str = Query(alias="toLang"),
) -> Translation:
    user = current_user_service.get_current_user_from_request(request)
    current_user_service.authorize_document_request(
        user,
        document_id=document_id,
    )

    return document_service.get_chapter(
        document_id=document_id,
        from_lang=from_lang,
        to_lang=to_lang,
        chapter_num=chapter_num,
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
    user = current_user_service.get_current_user_from_request(request)
    return org_service.get_orgs_by_username(user.username)


@app.get("/orgs/{org_id}")
async def get_org(org_id: str):
    return org_service.get_org_by_id(org_id)


@app.post("/orgs/{org_id}/sign-up")
async def sign_up_user_for_org(request: Request):
    user = current_user_service.get_current_user_from_request(request)
    return org_service.sign_up_user(
        request.path_params.get("org_id"),
        sub=user.id,
        code=request.query_params.get("code"),
    )


@app.get("/users/sessions/latest")
async def get_latest_session(request: Request):
    user = current_user_service.get_current_user_from_request(request)
    session = session_service.get_latest_session(user.id)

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
    user = current_user_service.get_current_user_from_request(request)
    session = session_service.get_session(
        user.id,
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
            (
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
                    num_encounters=v[3] if len(v) > 3 else 1,
                )
            )
            for v in session.vocab
        ]
    except Exception:
        pass

    return {
        **session.dict(by_alias=True, exclude={"vocab"}),
        "vocab": vocab,
    }


@app.put("/users/sessions/documents/{document_id}")
async def update_session(
    document_id: str,
    request: Request,
) -> DocumentSession:
    session = await request.json()
    user = current_user_service.get_current_user_from_request(request)

    # Load document metadata on session creation
    if session.get("id") is None:
        document_overview = document_service.get_overview(
            document_id=session.get("documentId"),
            from_lang=session.get("fromLang"),
            to_lang=session.get("toLang"),
        )

        if document_overview is None:
            raise ValueError("Invalid document")

        session = { **document_overview.dict(), **session }
        session = parse_obj_as(DocumentSession, session)
    else:
        session = parse_obj_as(DocumentSession, session)

    if session.document_id != document_id:
        raise Exception("Cannot update session for a different document")

    session = DocumentSession(
        **session.dict(by_alias=True, exclude={"vocab"}),
        vocab=[
            (
                v
                if isinstance(v, tuple)
                else (
                    v.word.token,
                    v.word.clean,
                    v.character_num,
                    v.num_encounters,
                )
            )
            for v in session.vocab
        ],
    )
    session_service.update_session(user.id, session)
    return session


handler = Mangum(app, lifespan="off")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=os.getenv("PORT", 5000))
