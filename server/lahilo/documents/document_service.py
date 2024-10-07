from typing import List, Optional, Tuple, Mapping

from lahilo.util.cache import lru_cache_with_ttl
from pydantic import BaseModel, Field, Extra

from .document import Document, DocumentOverview
from .document_reader import DocumentReader, LocalDocumentReader


class Translation(
    BaseModel,
    extra=Extra.ignore,
    allow_population_by_field_name=True,
):
    original: str
    translated: Optional[str]


class DocumentService:
    """Uses dictionaries from Wiktionary

    See: https://en.wiktionary.org/wiki/User:Matthias_Buchmeier
    """

    def __init__(
        self,
        *,
        preload: List[Tuple[str, str]] = None,
        document_reader: DocumentReader = None,
    ):
        self._documents = dict()
        self._document_reader = document_reader or LocalDocumentReader()

        if preload is not None:
            for document_id, lang in preload:
                self._documents.get(document_id=document_id, lang=lang)

    @lru_cache_with_ttl(ttl=60)
    def get_overview(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ) -> DocumentOverview:
        document = self._document_reader.get(
            document_id=document_id,
            lang=from_lang,
        )

        return DocumentOverview(**document.dict())

    @lru_cache_with_ttl(ttl=60)
    def get_docs(
        self,
        group: Optional[str] = "public",
        group_id: Optional[str] = "demo",
        lang: Optional[str] = None,
        to_lang: Optional[str] = None,
        cursor: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Tuple[List[Document], str]:
        return self._document_reader.get_all(
            group=group,
            group_id=group_id,
            lang=lang,
            to_lang=to_lang,
            cursor=cursor,
            limit=limit,
        )

    def query(
        self: str,
        groups: List[Tuple[str, str]],
        difficulty: Optional[str] = None,
        from_lang: Optional[str] = None,
        to_lang: Optional[str] = None,
        cursor: Optional[str] = None,
        limit: Optional[int] = None,
    ) -> Tuple[List[Document], str]:
        return self._document_reader.query(
            groups=groups,
            lang=from_lang,
            to_lang=to_lang,
            cursor=cursor,
            limit=limit,
            difficulty=difficulty,
        )

    @lru_cache_with_ttl(ttl=60, maxsize=50)
    def get_chapter(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
        chapter_num: int,
    ) -> Tuple[str, str]:
        chapter = self._document_reader.get_chapter(
            document_id=document_id,
            lang=from_lang,
            chapter_num=chapter_num,
        )

        try:
            translated_chapter_num = self.get_chapter_num(
                document_id=document_id,
                from_lang=from_lang,
                to_lang=to_lang,
                chapter_num=chapter_num,
            )

            translated_chapter = self._document_reader.get_chapter(
                document_id=document_id,
                lang=to_lang,
                chapter_num=translated_chapter_num,
            )

            return Translation(
                original=chapter,
                translated=translated_chapter,
            )
        except Exception:
            return Translation(original=chapter)

    @lru_cache_with_ttl(ttl=60, maxsize=50)
    def _get_chapter_mapping(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ) -> Mapping[str, str]:
        return self._document_reader.get_meta(
            document_id,
            lang=from_lang,
            to_lang=to_lang,
        ).get("mapping", {})

    @lru_cache_with_ttl(ttl=60, maxsize=50)
    def get_chapter_num(
        self,
        *,
        document_id: str,
        from_lang: str,
        to_lang: str,
        chapter_num: int,
    ) -> Optional[int]:
        mapping = self._get_chapter_mapping(
            document_id=document_id,
            from_lang=from_lang,
            to_lang=to_lang,
        )

        return mapping.get(chapter_num)
