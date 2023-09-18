from argparse import ArgumentParser
from pathlib import Path

from lahilo.documents.document_import_service import DocumentImportService
from lahilo.documents.document_import_reader import LocalDocumentImportReader
from lahilo.documents.document_reader import LocalDocumentReader
from lahilo.language import DictionaryFactory

if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--disable-download", action="store_true")
    parser.add_argument("--review", action="store_true")
    parser.add_argument("--mistakes", action="store_true")
    (args, _) = parser.parse_known_args()

    subdirectory = "documents"
    if args.review:
        subdirectory = "review"
    if args.mistakes:
        subdirectory = "mistakes"

    local_document_import_reader = LocalDocumentImportReader()
    local_document_reader = LocalDocumentReader(
        Path(__file__).parent.absolute() / f"data/{subdirectory}"
    )
    dictionary_factory = DictionaryFactory()

    document_import_service = DocumentImportService(
        local_document_import_reader,
        local_document_reader,
        dictionary_factory,
        documents_dir=Path(__file__).parent.absolute() / f"data/{subdirectory}",
    )

    # document_import_service.import_all(
    #     disable_download=args.disable_download,
    # )
    # document_import_service.write_all_sections_from_index()
    # document_import_service.write_all_sections()
    # document_import_service.update_all_meta()
    document_import_service.update_all_mapping()
