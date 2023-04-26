from typing import List, Optional, Tuple, Mapping, Tuple
from pathlib import Path
from functools import lru_cache
import json

from .document_parsing_service import (
    DocumentParsingService,
    Document,
    DocumentOverview,
)


class DocumentService:
    """Uses dictionaries from Wiktionary

    See: https://en.wiktionary.org/wiki/User:Matthias_Buchmeier
    """

    def __init__(self, preload: List[Tuple[str, str]] = None):
        self._documents = dict()

        self._document_dir = Path(__file__).parent.absolute() / "../data"

        if preload is not None:
            for document_id, lang in preload:
                self._documents.get(document_id=document_id, lang=lang)

    @classmethod
    def _key(cls, *, document_id: str, lang: str):
        return f"{document_id}:{lang}"

    @lru_cache
    def _read_document(self, *, document_id: str, lang: str) -> str:
        return DocumentParsingService.parse(
            self._document_dir / f"{lang}/{document_id}/document.epub",
            lang=lang,
        )

    def get(
        self,
        *,
        document_id: str,
        lang: str,
    ) -> Document:
        document = self._documents.get(
            DocumentService._key(document_id=document_id, lang=lang)
        )

        if document is None:
            document = self._read_document(
                document_id=document_id,
                lang=lang,
            )

            self._documents[
                DocumentService._key(document_id=document_id, lang=lang)
            ] = document

        return Document(id=document_id, **document.dict(exclude={"id"}))

    def get_overview(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ) -> DocumentOverview:
        document = self.get(
            document_id=document_id,
            lang=from_lang,
        )

        return DocumentOverview(**document.dict())

    def get_chapter(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
        chapter_num: int,
    ) -> Tuple[str, str]:
        translated_chapter_num = self.get_chapter_num(
            document_id=document_id,
            from_lang=from_lang,
            to_lang=to_lang,
            chapter_num=chapter_num,
        )

        document = self.get(document_id=document_id, lang=from_lang)
        translated_document = self.get(document_id=document_id, lang=to_lang)

        return (
            document.chapters.get(chapter_num),
            translated_document.chapters.get(translated_chapter_num),
        )

    @lru_cache
    def _get_chapter_mapping(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ) -> Mapping[str, str]:
        with open(
            self._document_dir / f"{from_lang}/{document_id}/{to_lang}.json"
        ) as f:
            return json.load(f)

    def get_chapter_num(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
        chapter_num: int,
    ) -> Optional[int]:
        return self._get_chapter_mapping(
            document_id=document_id,
            from_lang=from_lang,
            to_lang=to_lang,
        ).get(chapter_num)
