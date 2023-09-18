from argparse import ArgumentParser
import logging
from glob import glob
import json
from pathlib import Path

from lahilo.documents import DocumentIndexFile

from src.scrapers import read_document_indices


logging.getLogger().setLevel(logging.INFO)


def main():
    parser = ArgumentParser()
    parser.add_argument(
        "--source",
        type=str,
        default="project_gutenberg",
    )
    parser.add_argument("--group", type=str, default="public")
    parser.add_argument("--group-id", type=str, default="public-domain")
    parser.add_argument("--output", type=str, default="../server/lahilo/data/index")
    (args, _) = parser.parse_known_args()

    doc_index_path = DocumentIndexFile(
        group=args.group,
        group_id=args.group_id,
    ).path()
    parser.add_argument(
        "--input-pattern",
        type=str,
        default=f"source=*/lang=*/{doc_index_path}",
    )
    args = parser.parse_args()

    document_indices = read_document_indices(f"data/index/{args.input_pattern}")

    document_indices_map = {}
    for document_index, _ in document_indices:
        if document_index.id not in document_indices_map:
            document_indices_map[document_index.id] = []

        document_indices_map[document_index.id].append(document_index)

    for document_id, document_indices in document_indices_map.items():
        index_file = (
            Path(args.output)
            / DocumentIndexFile(
                group=args.group,
                group_id=args.group_id,
                document_id=document_id,
            ).path()
        )

        index_file.absolute().parent.mkdir(parents=True, exist_ok=True)
        with open(index_file, "w") as f:
            json.dump([di.dict() for di in document_indices], f, indent=2)


if __name__ == "__main__":
    main()
