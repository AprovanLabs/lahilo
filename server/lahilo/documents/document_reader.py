from pathlib import Path
import os
from functools import lru_cache
from tempfile import TemporaryDirectory
from typing import ClassVar, List, Tuple, Optional
import json
from glob import glob
import logging
import urllib.request
import io
import gzip
from pydantic import BaseModel, Field


from .document import (
    DocumentParser,
    Document,
    get_group_and_group_id_from_document_id,
    get_lang_and_variant_from_lang,
)
from .partitioned_file import PartitionedFile

import awswrangler as wr
import numpy as np


class SessionDocument(Document):
    class Session(BaseModel, allow_population_by_field_name=True):
        character_num: int = Field(alias="characterNum")
        num_vocab: int = Field(alias="numVocab")
        lang: str

    sessions: Optional[List[Session]] = Field(default_factory=list)


class DocumentFile(PartitionedFile):
    file_name: ClassVar[str] = "document.epub"

    group: Optional[str]
    group_id: Optional[str]
    lang: Optional[str]
    variant: Optional[str]
    document_id: Optional[str]


class DocumentExcerptFile(PartitionedFile):
    file_name: ClassVar[str] = "excerpt.txt"

    group: Optional[str]
    group_id: Optional[str]
    lang: Optional[str]
    variant: Optional[str]
    document_id: Optional[str]
    section_type: Optional[str] = "chapter"
    section_id: Optional[int]


class DocumentMetadataFile(PartitionedFile):
    file_name: ClassVar[str] = "meta.json"

    group: Optional[str]
    group_id: Optional[str]
    lang: Optional[str]
    variant: Optional[str]
    document_id: Optional[str]
    info = "metadata"


class MappingFile(PartitionedFile):
    file_name: ClassVar[str] = "to_lang_meta.json"

    group: Optional[str]
    group_id: Optional[str]
    lang: Optional[str]
    variant: Optional[str]
    document_id: Optional[str]
    to_lang: Optional[str]
    to_variant: Optional[str]


class DocumentReader:
    def download(
        self,
        url: str,
        *,
        document_id: str,
        lang: str,
    ) -> bool:
        raise NotImplementedError()

    def read(self, *, document_id: str, lang: str) -> str:
        raise NotImplementedError()

    def get_meta(
        self,
        document_id: str,
        lang: str,
        to_lang: Optional[str] = None,
    ):
        raise NotImplementedError()

    # Read via raw file
    # def get(
    #     self,
    #     document_id: str,
    #     lang: str,
    # ) -> Document:
    #     document = self.read(document_id=document_id, lang=lang)
    #     return Document(id=document_id, **document.dict(exclude={"id"}))

    def get(
        self,
        document_id: str,
        lang: str,
    ) -> Document:
        return Document(
            **{
                "id": document_id,
                **self.get_meta(document_id, lang),
            }
        )

    def get_all(
        self,
        group: str,
        group_id: str,
        lang: str,
        to_lang: Optional[str] = None,
        cursor: Optional[str] = None,
        limit: Optional[int] = None,
    ):
        raise NotImplementedError()


class LocalDocumentReader(DocumentReader):
    document_dir: str

    def __init__(
        self,
        document_dir: str = None,
        filter: str = None,
    ):
        self.document_dir = (
            Path(f"{str(document_dir).removesuffix('/')}/")
            if document_dir
            else Path(__file__).parent.absolute() / "../data/documents"
        )
        self._filter = filter

    def download(self, url: str, *, document_id: str, lang: str) -> bool:
        """Download document from url and save to local file system"""
        try:
            lang_, variant = get_lang_and_variant_from_lang(lang)
            group, group_id = get_group_and_group_id_from_document_id(document_id)

            local_path = (
                self.document_dir
                / DocumentFile(
                    lang=lang_,
                    variant=variant,
                    group=group,
                    group_id=group_id,
                    document_id=document_id,
                ).path()
            )

            if local_path.exists():
                logging.debug("Document already exists at %s", local_path)
                return False

            logging.info("Downloading document from %s to %s", url, local_path)

            os.makedirs(local_path.parent, exist_ok=True)
            with urllib.request.urlopen(url) as u, open(local_path, "wb") as f:
                s = u.read()
                f.write(s)

                return True
        except Exception:
            return False

    def path(self, *, document_id: str, lang: str) -> Path:
        lang_, variant = get_lang_and_variant_from_lang(lang)
        group, group_id = get_group_and_group_id_from_document_id(document_id)

        document_path = (
            self.document_dir
            / DocumentFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
            ).path()
        )

        return Path(document_path).parent.resolve()

    @lru_cache(maxsize=20)
    def read(self, *, document_id: str, lang: str) -> str:
        lang_, variant = get_lang_and_variant_from_lang(lang)
        group, group_id = get_group_and_group_id_from_document_id(document_id)

        document_path = (
            self.document_dir
            / DocumentFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
            ).path()
        )

        return DocumentParser.parse(
            document_path,
            lang=lang,
        )

    @lru_cache(maxsize=None)
    def get_meta(
        self,
        document_id: str,
        lang: str,
        to_lang: Optional[str] = None,
    ):
        lang_, variant = get_lang_and_variant_from_lang(lang)
        group, group_id = get_group_and_group_id_from_document_id(document_id)

        with open(
            self.document_dir
            / DocumentMetadataFile(
                group=group,
                group_id=group_id,
                lang=lang_,
                variant=variant,
                document_id=document_id,
            ).path()
        ) as f:
            document_metadata = json.load(f)

        if to_lang is None:
            return document_metadata

        to_lang_, to_variant = to_lang.split("-")
        with open(
            self.document_dir
            / MappingFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
                to_lang=to_lang_,
                to_variant=to_variant,
            ).path()
        ) as f:
            document_mapping = json.load(f).get("mapping", {})

        return {**document_metadata, "mapping": document_mapping}

    def delete(self, *, document_id: str, lang: str):
        lang_, variant = get_lang_and_variant_from_lang(lang)
        group, group_id = get_group_and_group_id_from_document_id(document_id)

        document_path = (
            self.document_dir
            / DocumentFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
            ).path()
        ).parent.absolute()

        os.system(f"rm -rf {document_path}")

    def get_chapter(
        self,
        *,
        document_id: str,
        lang: str,
        chapter_num: int,
    ) -> Optional[str]:
        lang_, variant = get_lang_and_variant_from_lang(lang)
        group, group_id = get_group_and_group_id_from_document_id(document_id)

        excerpt_path = (
            self.document_dir
            / DocumentExcerptFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
                section_id=str(chapter_num),
            ).path()
        )

        try:
            with open(excerpt_path, "r") as f:
                return f.read()
        except Exception as e:
            raise Exception(f"{excerpt_path}: {e}")

    def get_all(
        self,
        group: Optional[str] = None,
        group_id: Optional[str] = None,
        lang: Optional[str] = None,
        to_lang: Optional[str] = None,
        cursor: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Tuple[List[Document], str]:
        lang_, variant, *_ = [None, None] if lang is None else [*lang.split("-"), None]

        document_glob = (
            self.document_dir
            / DocumentMetadataFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
            ).path()
        )

        try:
            docs = []

            for path in glob(str(document_glob)):
                if self._filter and self._filter not in path:
                    continue

                with open(path, "r") as f:
                    docs.append(Document(**json.load(f)))

            # Use cursor as 'offset' to skip documents
            if cursor:
                docs = docs[int(cursor) :]

            if not limit:
                return [docs, str(len(docs))]

            return [
                docs[:limit],
                str(limit) if cursor is None else str((limit) + int(cursor)),
            ]
        except Exception as e:
            logging.error(f"Error reading {document_glob}: {e}")
            return [[], None]

    def query(
        self,
        *,
        lang: Optional[str] = None,
        to_lang: Optional[str] = None,
        groups: Optional[List[Tuple[str, str]]] = None,
        cursor: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Tuple[List[Document], str]:
        raise NotImplementedError()


class AwsDocumentReader(DocumentReader):
    _BASE_DOCS_QUERY = """
    SELECT
      id,
      title,
      author,
      description,
      url,
      "format",
      file_name,
      difficulty,
      num_chapters,
      license,
      popularity,
      "group",
      group_id,
      lang,
      variant,
      document_id,
      info,
      CAST(subjects AS JSON) AS subjects,
      CAST("index" AS JSON) AS "index",
      CAST(to_langs AS JSON) AS to_langs
    FROM documents
    """
    _BASE_DOCS_QUERY_WITH_SESSIONS = """
    WITH sessions AS (
      SELECT
        document_id,
        from_lang,
        to_lang,
        character_num,
        CARDINALITY(vocab) AS num_vocab
      FROM sessions
      WHERE
        pk = 'session#' || :user_id
        AND sk
          BETWEEN 'from_lang#' || :lang || '-' || :variant || '#to_lang#' || :to_lang || '#0'
          AND 'from_lang#' || :lang || '-' || :variant || '#to_lang#' || :to_lang || '#z'
    ),
    documents_with_sessions AS (
      SELECT
        d.*,
        CASE
          WHEN s.character_num IS NOT NULL
          THEN CAST(
            MAP(
              ARRAY [ 'character_num', 'num_vocab', 'lang' ],
              ARRAY [
                CAST(s.character_num AS JSON),
                CAST(s.num_vocab AS JSON),
                CAST(s.to_lang AS JSON)
              ]
            ) AS JSON
          )
          ELSE NULL
        END AS "session"
      FROM documents d
      LEFT JOIN sessions s
        ON d.document_id = s.document_id
        AND d.lang = SPLIT_PART(s.from_lang, '-', 1)
        AND d.variant = SPLIT_PART(s.from_lang, '-', 2)
    )
    SELECT
      id,
      MIN(title) AS title,
      MIN(author) AS author,
      MIN(description) AS description,
      MIN(url) AS url,
      MIN("format") AS "format",
      MIN(file_name) AS file_name,
      MIN(difficulty) AS difficulty,
      MIN(num_chapters) AS num_chapters,
      MIN(license) AS license,
      MIN(popularity) AS popularity,
      MIN("group") AS "group",
      MIN(group_id) AS group_id,
      MIN(lang) AS lang,
      MIN(variant) AS variant,
      MIN(document_id) AS document_id,
      MIN(info) AS info,
      CAST(MIN(subjects) AS JSON) AS subjects,
      CAST(MIN("index") AS JSON) AS "index",
      CAST(MIN(to_langs) AS JSON) AS to_langs,
      FILTER(ARRAY_AGG("session"), e -> e IS NOT NULL) AS "sessions"
    FROM documents_with_sessions dws
    """

    bucket: str
    s3_prefix: str

    def __init__(
        self,
        bucket,
        sql_client,
        s3_prefix: str = "documents",
    ):
        self.bucket = bucket
        self.sql_client = sql_client
        self.s3_prefix = s3_prefix.rstrip("/") + "/"

    @property
    def _s3_path(self):
        return f"s3://{self.bucket.name}/{self.s3_prefix or ''}"

    @lru_cache(maxsize=20)
    def read(self, *, document_id: str, lang: str) -> str:
        with TemporaryDirectory() as root_dir:
            local_file_path = f"{root_dir}/document.epub"

            lang_, variant = get_lang_and_variant_from_lang(lang)
            group, group_id = get_group_and_group_id_from_document_id(
                document_id,
            )

            s3_path = (
                self.s3_prefix
                + DocumentFile(
                    lang=lang_,
                    variant=variant,
                    group=group,
                    group_id=group_id,
                    document_id=document_id,
                ).path()
            )

            self.bucket.download_file(s3_path, local_file_path)

            return DocumentParser.parse(
                local_file_path,
                lang=lang,
            )

    def get_chapter(
        self,
        *,
        document_id: str,
        lang: str,
        chapter_num: int,
    ) -> Optional[str]:
        lang_, variant = get_lang_and_variant_from_lang(lang)
        group, group_id = get_group_and_group_id_from_document_id(document_id)

        s3_key = (
            self.s3_prefix
            + DocumentExcerptFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
                section_id=str(chapter_num),
            ).path()
        )

        try:
            buf = io.BytesIO()
            self.bucket.download_fileobj(Key=s3_key, Fileobj=buf)

            try:
                return gzip.decompress(buf.getvalue()).decode("utf-8")
            except Exception:
                return buf.getvalue().decode("utf-8")

        except Exception as e:
            raise Exception(f"{s3_key}: {e}")

    def get_meta(
        self,
        document_id: str,
        lang: str,
        to_lang: str = None,
    ):
        try:
            lang_, variant = get_lang_and_variant_from_lang(lang)
        except Exception:
            logging.error(f"Invalid lang: {lang}")
            return None

        group, group_id = get_group_and_group_id_from_document_id(document_id)

        s3_path = (
            self._s3_path
            + DocumentMetadataFile(
                group=group,
                group_id=group_id,
                lang=lang_,
                variant=variant,
                document_id=document_id,
            ).path()
        )

        document_metadata = (
            wr.s3.read_json(
                s3_path,
                lines=True,
            )
            .iloc[0]
            .replace([np.nan], [None])
            .to_dict()
        )

        if to_lang is None or document_metadata is None:
            return document_metadata

        to_lang_, to_variant = to_lang.split("-")

        document_mapping = (
            wr.s3.read_json(
                self._s3_path
                + MappingFile(
                    lang=lang_,
                    variant=variant,
                    group=group,
                    group_id=group_id,
                    document_id=document_id,
                    to_lang=to_lang_,
                    to_variant=to_variant,
                ).path(),
                dtype=False,
                orient="columns",
                lines=True,
            )
            .replace([np.nan], [None])
            .iloc[0]
            .to_dict()
        ).get("mapping", {})

        return {**document_metadata, "mapping": document_mapping}

    def get_all(
        self,
        group: Optional[str] = None,
        group_id: Optional[str] = None,
        lang: Optional[str] = None,
        to_lang: Optional[str] = None,
        cursor: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Tuple[List[Document], str]:
        return self.query(
            lang=lang,
            to_lang=to_lang,
            groups=[(group, group_id)],
            cursor=cursor,
            limit=limit,
        )

    def query(
        self,
        *,
        lang: Optional[str] = None,
        to_lang: Optional[str] = None,
        groups: Optional[List[Tuple[str, str]]] = None,
        cursor: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Tuple[List[SessionDocument], str]:
        lang, variant, *_ = get_lang_and_variant_from_lang(lang)

        if groups is None:
            groups = []

        user_id = next(
            iter([group_id for group, group_id in groups if group == "user"]),
            None,
        )

        query = (
            self._BASE_DOCS_QUERY_WITH_SESSIONS if user_id else self._BASE_DOCS_QUERY
        )
        params = {
            "lang": lang,
            "variant": variant,
            "to_lang": to_lang,
            "user_id": user_id,
        }

        # Primary language filters
        predicates = []
        for col in [
            "lang",
            "variant",
        ]:
            if locals().get(col) is None:
                continue
            predicates.append(f'"{col}" = :{col}')

        # Group filters
        if len(groups) > 0:
            group_predicates = []
            for i, (group, group_id) in enumerate(groups):
                group_col = f"group_{i}"
                group_id_col = f"group_id_{i}"

                group_predicate = "(" if group_id else ""
                group_predicate += f'"group" = :{group_col} '
                group_predicate += (
                    f'AND "group_id" = :{group_id_col}' if group_id else ""
                )
                group_predicate += ")" if group_id else ""

                group_predicates.append(group_predicate)

                params[group_col] = group
                params[group_id_col] = group_id

            predicates.append(
                f"""
                {'(' if len(groups) > 1 else ''}
                {' OR '.join(group_predicates)}
                {')' if len(groups) > 1 else ''}
                """
            )

        # Filter by to_lang if any translations exist
        if to_lang:
            predicates.append(
                "((CARDINALITY(to_langs) = 1) OR CONTAINS(to_langs, :to_lang))"
            )

        if predicates:
            query += f" WHERE {' AND '.join(predicates)}"

        if user_id:
            query += " GROUP BY id ORDER BY CARDINALITY(sessions) DESC"

        try:
            [docs, cursor] = self.sql_client.execute(
                query,
                params=params,
                limit=limit,
                cursor=cursor,
            )

            if docs is None or len(docs) == 0:
                return [docs, None]

            docs = [
                {
                    **doc,
                    "sessions": json.loads(doc.get("sessions", "[]")),
                    "subjects": json.loads(doc.get("subjects")),
                    "index": json.loads(doc.get("index")),
                    "to_langs": json.loads(doc.get("to_langs")),
                }
                for doc in docs
            ]

            return [
                [SessionDocument(**doc) for doc in docs],
                cursor,
            ]

        except Exception as e:
            logging.error(f"Error reading {e}")
            return [[], None]
