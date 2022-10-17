from typing import List, Tuple

from services import DictionaryService
from helpers import DocumentParser, Document


class DocumentService:
    def __init__(self, preload: List[Tuple[str, str]] = None):
        self._documents = dict()
        self._document_dir = "data"

        if preload is not None:
            for document_id, lang in preload:
                self._documents.get(
                    document_id=document_id, lang=lang)

    @classmethod
    def _key(cls, *, document_id: str, lang: str):
        return f"{document_id}:{lang}"

    def _read_document(self, *, document_id: str, lang: str) -> str:
        return DocumentParser.parse(
            f"{self._document_dir}/{lang}/{document_id}.epub",
            lang=lang
        )

    def get(self, *, document_id: str, lang: str) -> Document:
        document = self._documents.get(
            DocumentService._key(document_id=document_id, lang=lang))

        if document is None:
            document = self._read_document(
                document_id=document_id, lang=lang)

            self._documents.update({
                DocumentService._key(document_id=document_id, lang=lang): document
            })

        return document

    def get_chapter(self, *, document_id: str, lang: str, chapter_id: int) -> str:
        document = self.get(document_id=document_id, lang=lang)

        return document.chapters.get(chapter_id)
