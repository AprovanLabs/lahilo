from typing import List, Mapping, Tuple, Set
import logging
import itertools
import json
import os

from .document_import_reader import DocumentImportReader
from .document_import_reader import DocumentIndex
from .document_reader import (
    DocumentReader,
    DocumentFile,
    DocumentExcerptFile,
    DocumentMetadataFile,
    MappingFile,
)
from .document import DocumentParser, Document, get_lang_and_variant_from_lang
from language import DictionaryFactory, SUPPORTED_LANGUAGE_PAIRS


logging.getLogger().setLevel(logging.INFO)


class DocumentImportService:
    document_import_reader: DocumentImportReader
    document_reader: DocumentReader
    dictionary_factory: DictionaryFactory

    # TODO: Move to an index writer class
    documents_dir: str

    def __init__(
        self,
        document_import_reader: DocumentImportReader,
        document_reader: DocumentReader,
        dictionary_factory: DictionaryFactory,
        documents_dir: str = "data/documents/",
    ):
        self.document_import_reader = document_import_reader
        self.document_reader = document_reader
        self.dictionary_factory = dictionary_factory

        self.documents_dir = documents_dir

    def import_all(self):
        for document_id, document_indices in self.document_import_reader.get_all():
            self._import_document(
                document_id,
                document_indices=document_indices,
            )

    def import_doc(self, document_id: str, **kwargs):
        document_indices = self.document_import_reader.get_index(
            document_id=document_id
        )

        self._import_document(
            document_id,
            document_indices=document_indices,
            **kwargs,
        )

    def write_all_sections(self):
        for document_id, document_indices in self.document_import_reader.get_all():
            print(document_id)
            if document_id != "public:demo:don_quixote_volume1":
                continue

            documents = self._read_all(document_id, document_indices)
            for document, doc_index in documents:
                self._write_sections(document_id, document, doc_index)

    def get_mapping(
        self,
        doc1: Document,
        doc2: Document,
    ) -> Mapping[str, str]:
        from_lang, to_lang = doc1.lang, doc2.lang
        dictionary = self.dictionary_factory.get(
            from_lang,
            to_lang,
        )

        return DocumentParser(
            from_lang,
            to_lang,
            dictionary=dictionary,
        ).match(doc1, doc2)

    def _write_sections(
        self,
        document_id: str,
        document: Document,
        doc_index: DocumentIndex,
    ):
        lang_, variant = get_lang_and_variant_from_lang(document.lang)

        for chapter_num, chapter in document.chapters.items():
            path = (
                self.documents_dir
                + DocumentExcerptFile(
                    group=doc_index.group,
                    group_id=doc_index.group_id,
                    lang=lang_,
                    variant=variant,
                    document_id=document_id,
                    section_id=str(chapter_num),
                ).path()
            )

            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w") as f:
                f.write(chapter)

    def _write_meta(
        self,
        document_id: str,
        *,
        languages: Set[str],
        doc_index: DocumentIndex,
    ):
        lang_, variant = get_lang_and_variant_from_lang(doc_index.lang)

        path = (
            self.documents_dir
            + DocumentMetadataFile(
                group=doc_index.group,
                group_id=doc_index.group_id,
                lang=lang_,
                variant=variant,
                document_id=document_id,
            ).path()
        )

        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w") as meta_f:
            meta = {
                **doc_index.dict(),
                "file_name": DocumentFile.file_name,
                "to_langs": list(languages - set([doc_index.lang])),
            }
            meta_f.write(json.dumps([meta]))

    def _write_mapping(
        self,
        document_id: str,
        *,
        doc_index: DocumentIndex,
        to_lang: str,
        mapping: Mapping[str, str],
    ):
        lang_, variant = get_lang_and_variant_from_lang(doc_index.lang)
        to_lang, to_variant = get_lang_and_variant_from_lang(to_lang)

        path = (
            self.documents_dir
            + MappingFile(
                group=doc_index.group,
                group_id=doc_index.group_id,
                lang=lang_,
                variant=variant,
                document_id=document_id,
                to_lang=to_lang,
                to_variant=to_variant,
            ).path()
        )

        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w") as mapping_f:
            mapping = {
                "mapping": mapping,
            }
            mapping_f.write(json.dumps([mapping]))

    def _read_all(
        self,
        document_id: str,
        document_indices: List[DocumentIndex],
    ) -> List[Tuple[Document, DocumentIndex]]:
        """Get all documents, sorted by chapter length"""
        return sorted(
            [
                (
                    self.document_reader.read(
                        document_id=document_id,
                        lang=document_index.lang,
                    ),
                    document_index,
                )
                for document_index in document_indices
            ],
            key=lambda d: len(d[0].chapters),
        )

    def _import_document(
        self,
        document_id: str,
        document_indices: List[DocumentIndex],
        download: bool = True,
    ):
        document_indices = [
            di
            for di in document_indices
            if not download
            or (
                di.url is not None
                and self.document_reader.download(
                    di.url,
                    document_id=document_id,
                    lang=di.lang,
                )
            )
        ]

        if len(document_indices) == 0:
            return

        documents = self._read_all(document_id, document_indices)
        languages = set([doc_index.lang for _, doc_index in documents])

        for document, doc_index in documents:
            self._write_sections(document_id, document, doc_index)

        for (doc1, doc1_index), (doc2, doc2_index) in itertools.combinations(
            documents,
            2,
        ):
            if doc2.lang not in SUPPORTED_LANGUAGE_PAIRS.get(doc1.lang):
                doc1, doc2 = doc2, doc1
                doc1_index, doc2_index = doc2_index, doc1_index

            if doc2.lang not in SUPPORTED_LANGUAGE_PAIRS.get(doc1.lang):
                continue

            logging.info(
                "%s (%s) -> %s (%s)",
                doc1_index.title,
                doc1_index.lang,
                doc2_index.title,
                doc2_index.lang,
            )

            # Doc 1
            d12_mapping = self.get_mapping(doc1, doc2)
            self._write_meta(
                document_id,
                languages=languages,
                doc_index=doc1_index,
            )
            self._write_mapping(
                document_id,
                doc_index=doc1_index,
                to_lang=doc2_index.lang,
                mapping=d12_mapping,
            )

            # Doc 2
            # d21_mapping = self.get_mapping(doc2, doc1)
            d21_mapping = {v: k for k, v in d12_mapping.items()}
            self._write_meta(
                document_id,
                languages=languages,
                doc_index=doc2_index,
            )
            self._write_mapping(
                document_id,
                doc_index=doc2_index,
                to_lang=doc1_index.lang,
                mapping=d21_mapping,
            )
