from documents.document_import_service import DocumentImportService
from documents.document_import_reader import LocalDocumentImportReader
from documents.document_reader import LocalDocumentReader
from language import DictionaryFactory

if __name__ == "__main__":
    local_document_import_reader = LocalDocumentImportReader()
    local_document_reader = LocalDocumentReader()
    dictionary_factory = DictionaryFactory()

    document_import_service = DocumentImportService(
        local_document_import_reader,
        local_document_reader,
        dictionary_factory,
    )

    document_import_service.import_all()
    # document_import_service.write_all_sections()
