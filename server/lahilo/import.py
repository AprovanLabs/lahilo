from argparse import ArgumentParser
from pathlib import Path

from lahilo.documents.document_import_service import DocumentImportService
from lahilo.documents.document_import_reader import LocalDocumentImportReader
from lahilo.documents.document_reader import LocalDocumentReader
from lahilo.language import DictionaryFactory


def main():
    parser = ArgumentParser()
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--meta", action="store_true")
    parser.add_argument("--mapping", action="store_true")
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--write-index", action="store_true")
    parser.add_argument("--filter", type=str, default=None)
    parser.add_argument("--disable-download", action="store_true")
    parser.add_argument("--two-or-more", action="store_true")
    parser.add_argument("--review", action="store_true")
    parser.add_argument("--mistakes", action="store_true")
    (args, _) = parser.parse_known_args()

    subdirectory = "documents"
    if args.review:
        subdirectory = "review"
    if args.mistakes:
        subdirectory = "mistakes"

    local_document_import_reader = LocalDocumentImportReader(
        # document_dir=... # Defaults to 'data/index'
        filter=args.filter,
    )
    local_document_reader = LocalDocumentReader(
        Path(__file__).parent.absolute() / f"data/{subdirectory}",
        filter=args.filter,
    )
    dictionary_factory = DictionaryFactory()

    document_import_service = DocumentImportService(
        local_document_import_reader,
        local_document_reader,
        dictionary_factory,
        documents_dir=Path(__file__).parent.absolute() /
        f"data/{subdirectory}",
    )

    # Import all documents from index
    if args.all:
        document_import_service.import_all(
            disable_download=args.disable_download,
            two_or_more=args.two_or_more,
        )
        return

    # Update excerpts
    if args.write:
        document_import_service.write_all_sections()
    elif args.write_index:
        document_import_service.write_all_sections_from_index()

    # Update file metadata
    if args.meta:
        document_import_service.update_all_meta()

    # Update doc-to-doc mapping
    if args.mapping:
        document_import_service.update_all_mapping()


if __name__ == "__main__":
    main()
