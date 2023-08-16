from pathlib import Path
from functools import lru_cache
from tempfile import TemporaryDirectory
from typing import ClassVar, Optional
import json
import logging

from .document import (
    DocumentParser,
    Document,
)
from .partitioned_file import PartitionedFile

import awswrangler as wr


class DocumentFile(PartitionedFile):
    file_name: ClassVar[str] = "document.epub"

    group: Optional[str]
    group_id: Optional[str]
    lang: Optional[str]
    variant: Optional[str]
    document_id: Optional[str]


class DocumentMetadataFile(PartitionedFile):
    file_name: ClassVar[str] = "meta.json"

    group: Optional[str]
    group_id: Optional[str]
    lang: Optional[str]
    variant: Optional[str]
    document_id: Optional[str]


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
    def read(self, *, document_id: str, lang: str) -> str:
        raise NotImplementedError()

    def get_meta(
        self,
        document_id: str,
        lang: str,
        to_lang: Optional[str] = None,
    ):
        raise NotImplementedError()

    def get(
        self,
        document_id: str,
        lang: str,
    ) -> Document:
        document = self.read(document_id=document_id, lang=lang)
        return Document(id=document_id, **document.dict(exclude={"id"}))

    def get_all(
        self,
        group: str,
        group_id: str,
        lang: str,
        to_lang: Optional[str] = None,
    ):
        raise NotImplementedError()


class LocalDocumentReader(DocumentReader):
    document_dir: str

    def __init__(self, document_dir: str = None):
        self.document_dir = document_dir or Path(__file__).parent.absolute() / "../data"

    @lru_cache(maxsize=20)
    def read(self, *, document_id: str, lang: str) -> str:
        lang_, variant = lang.split("-")
        group, group_id, *_ = document_id.split(":")

        return DocumentParser.parse(
            self.document_dir
            / DocumentFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
            ).path(),
            lang=lang,
        )

    @lru_cache(maxsize=None)
    def get_meta(
        self,
        document_id: str,
        lang: str,
        to_lang: Optional[str] = None,
    ):
        lang_, variant = lang.split("-")
        group, group_id, *_ = document_id.split(":")

        with open(
            self.document_dir
            / DocumentMetadataFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
                document_id=document_id,
            ).path()
        ) as f:
            document_metadata = json.load(f)[0]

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
            document_mapping = json.load(f)[0].get("mapping", {})

        return {**document_metadata, "mapping": document_mapping}


class AwsDocumentReader(DocumentReader):
    bucket: str
    s3_prefix: str

    def __init__(self, bucket, s3_prefix: str = "documents"):
        self.bucket = bucket
        self.s3_prefix = s3_prefix.rstrip("/") + "/"

    @property
    def _s3_path(self):
        return f"s3://{self.bucket.name}/{self.s3_prefix or ''}"

    @lru_cache(maxsize=20)
    def read(self, *, document_id: str, lang: str) -> str:
        with TemporaryDirectory() as root_dir:
            local_file_path = f"{root_dir}/document.epub"

            lang_, variant = lang.split("-")
            group, group_id, *_ = document_id.split(":")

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

    def get_meta(
        self,
        document_id: str,
        lang: str,
        to_lang: str = None,
    ):
        try:
            lang_, variant = lang.split("-")
        except Exception:
            logging.error(f"Invalid lang: {lang}")
            return None

        group, group_id, *_ = document_id.split(":")

        document_metadata = (
            wr.s3.read_json(
                self._s3_path
                + DocumentMetadataFile(
                    lang=lang_,
                    variant=variant,
                    group=group,
                    group_id=group_id,
                    document_id=document_id,
                ).path(),
            )
            .iloc[0]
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
            )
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
    ):
        lang_, variant, *_ = [None, None] if lang is None else [*lang.split("-"), None]

        s3_path = (
            self._s3_path
            + DocumentMetadataFile(
                lang=lang_,
                variant=variant,
                group=group,
                group_id=group_id,
            ).path()
        )

        return wr.s3.read_json(s3_path).to_dict(orient="records")


# Exception: group=public/group_id=demo/lang=en/variant=us/document_id=public:demo:don_quixote_volume1/document.epub
