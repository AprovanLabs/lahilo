from argparse import ArgumentParser
import logging
import json
from pathlib import Path
import shutil

from lahilo.documents import (
    DocumentIndexFile,
    DocumentFile,
    get_lang_and_variant_from_lang,
)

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
    parser.add_argument(
        "--output",
        type=str,
        default="../server/lahilo/data",
    )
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

    document_indices = read_document_indices(
        f"data/index/{args.input_pattern}",
    )

    document_indices_map = {}
    for document_index, _ in document_indices:
        if document_index.id not in document_indices_map:
            document_indices_map[document_index.id] = []

        document_indices_map[document_index.id].append(document_index)

    for document_id, document_indices in document_indices_map.items():
        index_file = (
            Path(f"{args.output}/index")
            / DocumentIndexFile(
                group=args.group,
                group_id=args.group_id,
                document_id=document_id,
            ).path()
        )

        index_file.absolute().parent.mkdir(parents=True, exist_ok=True)
        with open(index_file, "w") as f:
            json.dump(
                [di.dict() for di in document_indices],
                f,
                indent=2,
            )

        for document_index in document_indices:
            lang, variant = get_lang_and_variant_from_lang(document_index.lang)

            destination_document_path = Path(f"{args.output}/review") / DocumentFile(
                group=args.group,
                group_id=args.group_id,
                lang=lang,
                variant=variant,
                document_id=document_id,
            ).path()

            source_document_path = (
                Path(
                    f"data/index/source={args.source}/lang={document_index.lang}/group={args.group}/group_id={args.group_id}/document_id={document_id}",
                ) / document_index.file_name
            )

            if not source_document_path.exists():
                logging.error(
                    "Source document path does not exist: %s",
                    source_document_path,
                )
                continue

            destination_document_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(
                source_document_path,
                destination_document_path,
            )


if __name__ == "__main__":
    main()
