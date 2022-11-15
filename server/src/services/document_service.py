from typing import List, Optional, Tuple

from pathlib import Path

from .document_parsing_service import DocumentParsingService, Document, DocumentOverview


class DocumentService:
    def __init__(self, preload: List[Tuple[str, str]] = None):
        self._documents = dict()

        self._document_dir = Path(__file__).parent.absolute() / "../data"

        if preload is not None:
            for document_id, lang in preload:
                self._documents.get(document_id=document_id, lang=lang)

    @classmethod
    def _key(cls, *, document_id: str, lang: str):
        return f"{document_id}:{lang}"

    def _read_document(self, *, document_id: str, lang: str) -> str:
        return DocumentParsingService.parse(
            self._document_dir / f"{lang}/{document_id}.epub", lang=lang
        )

    def get(self, *, document_id: str, lang: str) -> Document:
        document = self._documents.get(
            DocumentService._key(document_id=document_id, lang=lang)
        )

        if document is None:
            document = self._read_document(document_id=document_id, lang=lang)

            self._documents[
                DocumentService._key(document_id=document_id, lang=lang)
            ] = document

        return Document(id=document_id, **document.dict(exclude={"id"}))

    def get_overview(self, *, document_id: str, lang: str) -> DocumentOverview:
        document = self.get(document_id=document_id, lang=lang)
        return DocumentOverview(**document.dict())

    def get_chapter(self, *, document_id: str, lang: str, chapter_num: int) -> str:
        document = self.get(document_id=document_id, lang=lang)

        return document.chapters.get(chapter_num)

    def get_chapter_num(
        self, *, document_id: str, from_lang: str, to_lang: str, chapter_num: int
    ) -> Optional[int]:
        return chapter_num
