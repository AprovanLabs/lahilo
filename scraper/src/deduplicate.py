from argparse import ArgumentParser
import logging
from pathlib import Path

from lahilo.documents import LocalDocumentReader, DocumentService


logging.getLogger().setLevel(logging.INFO)


def main():
    parser = ArgumentParser()
    parser.add_argument("--group", type=str, default="public")
    parser.add_argument("--group-id", type=str, default="public-domain")
    parser.add_argument(
        "--input-dir",
        type=str,
        default="../server/lahilo/data/documents",
    )
    (args, _) = parser.parse_known_args()

    local_document_reader = LocalDocumentReader(
        str(Path(args.input_dir).resolve()),
    )
    document_service = DocumentService(document_reader=local_document_reader)

    docs = document_service.get_docs(
        group=args.group,
        group_id=args.group_id,
    )

    logging.info(f"{len(docs[0])} documents\n")

    for doc in sorted(docs[0], key=lambda d: f"{d.title}:{d.lang}"):
        logging.info(f"{doc.lang} | {doc.id:28} | {doc.title}")


if __name__ == "__main__":
    main()
