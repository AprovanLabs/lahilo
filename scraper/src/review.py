from argparse import ArgumentParser
import logging
from pathlib import Path
import itertools
import os
import sys
import shutil

from lahilo.documents import LocalDocumentReader, DocumentService


logging.getLogger().setLevel(logging.INFO)


def print_side_by_side(a, b, size=30, space=4):
    while a or b:
        print(a[:size].ljust(size) + " " * space + b[:size])
        a = a[size:]
        b = b[size:]


def clear_console():
    os.system("clear")


def main():
    parser = ArgumentParser()
    parser.add_argument("--single", action="store_true")
    parser.add_argument("--group", type=str, default="public")
    parser.add_argument("--group-id", type=str, default="public-domain")
    parser.add_argument(
        "--input-dir",
        type=str,
        default="../server/lahilo/data/review",
    )
    (args, _) = parser.parse_known_args()

    local_document_reader = LocalDocumentReader(
        str(Path(args.input_dir).resolve()),
    )
    document_service = DocumentService(document_reader=local_document_reader)

    docs = document_service.get_docs(
        group=args.group,
        group_id=args.group_id,
    )[0]

    docs_map = {}
    for doc in docs:
        doc_id = doc.id
        if doc_id not in docs_map:
            docs_map[doc_id] = []

        docs_map[doc_id].append(doc)

    if args.single:
        docs_map = {k: v for k, v in docs_map.items() if len(v) == 1}
    else:
        docs_map = {k: v for k, v in docs_map.items() if len(v) != 1}

    num_docs = 0
    for v in docs_map.values():
        num_docs += len(v)
    logging.info("Number of documents: %s", num_docs)

    for document_id, docs in docs_map.items():
        chapter_num1, chapter_num2 = 1, 1
        accepted = set()
        skip = False

        for overviews in (
            [[d] for d in docs]
            if args.single
            else itertools.combinations(
                docs,
                2,
            )
        ):
            page_size = 1500
            offset1, offset2 = 0, 0
            last_choice = None

            doc1_overview, doc2_overview, *_ = list(overviews) + [None, None]

            while True:
                doc1 = local_document_reader.read(
                    document_id=document_id,
                    lang=doc1_overview.lang,
                )
                doc2 = (
                    local_document_reader.read(
                        document_id=document_id,
                        lang=doc2_overview.lang,
                    )
                    if doc2_overview
                    else None
                )

                doc1_mapping = local_document_reader.get_meta(
                    document_id=document_id,
                    lang=doc1_overview.lang,
                    to_lang=None if doc2_overview is None else doc2_overview.lang,
                ).get("mapping", {})
                doc2_mapping = (
                    {}
                    if doc2 is None
                    else local_document_reader.get_meta(
                        document_id=document_id,
                        lang=doc2_overview.lang,
                        to_lang=doc1_overview.lang,
                    ).get("mapping")
                )

                if doc2 and len(doc1_mapping.keys()) > len(doc2_mapping.keys()):
                    doc1, doc2 = doc2, doc1
                    doc1_mapping, doc2_mapping = doc2_mapping, doc1_mapping

                chapter1 = doc1.chapters.get(str(chapter_num1)).replace("\n", " ")[
                    offset1: (page_size + offset1)
                ]
                chapter2 = (
                    ""
                    if doc2 is None
                    else doc2.chapters.get(str(chapter_num2)).replace("\n", " ")[
                        offset2: (page_size + offset2)
                    ]
                )

                clear_console()

                if doc2:
                    print(
                        f"{document_id} ({len(doc1.chapters)} chapters vs / {len(doc2.chapters)} chapters)\n"
                    )
                else:
                    print(f"{document_id} ({len(doc1.chapters)} chapters)\n")

                print(
                    "\n".join([f"{k} -> {v}" for k, v in doc1_mapping.items()]))
                print()

                doc1_header = f"- {doc1.title} - {doc1.lang} / {chapter_num1} / {len(doc1.chapters)} ({'' if not doc2 else '/ ' + doc2.lang + ' '}{doc1_mapping.get(str(chapter_num1))}) - ({offset1} -> {offset1 + page_size}) -"
                doc2_header = (
                    ""
                    if not doc2
                    else f"- {doc2.title} - {doc2.lang} / {chapter_num2} / {len(doc2.chapters)} ({doc1.lang} / {doc2_mapping.get(str(chapter_num2))}) - ({offset2} -> ({offset2 + page_size}) -"
                )

                size = 90
                print_side_by_side(
                    f"{doc1_header}{''.join([' ' * (size - len(doc1_header))])}{chapter1}",
                    ""
                    if not doc2
                    else f"{doc2_header}{''.join([' ' * (size - len(doc2_header))])}{chapter2}",
                    size=size,
                    space=10,
                )

                print(
                    "\nAccept (a) Skip (s) Mistake (m) Delete left/right (dl/dr) Next/prev chapter left/right (nl/nr pl/pr) Scroll left/right (sl/sr) Sync left/right with mapping (jl/jr): ",
                    end="",
                )

                choice = input().lower()
                choice = choice or last_choice
                last_choice = choice

                if choice == "a":
                    accepted.add(doc1.lang)

                    doc1_path = str(
                        local_document_reader.path(
                            document_id=document_id,
                            lang=doc1.lang,
                        )
                    )
                    shutil.copytree(
                        doc1_path,
                        doc1_path.replace("review", "documents"),
                        dirs_exist_ok=True,
                    )

                    if doc2:
                        accepted.add(doc2.lang)
                        doc2_path = str(
                            local_document_reader.path(
                                document_id=document_id,
                                lang=doc2.lang,
                            )
                        )
                        shutil.copytree(
                            doc2_path,
                            doc2_path.replace("review", "documents"),
                            dirs_exist_ok=True,
                        )

                    break
                elif choice == "dl":
                    local_document_reader.delete(
                        document_id=document_id,
                        lang=doc1.lang,
                    )
                    break
                elif choice == "dr":
                    local_document_reader.delete(
                        document_id=document_id,
                        lang=doc2.lang,
                    )
                    break
                elif choice == "nl":
                    offset1 = 0
                    if chapter_num1 >= len(doc1.chapters):
                        continue
                    chapter_num1 += 1
                elif choice == "nr":
                    offset2 = 0
                    if chapter_num2 >= len(doc2.chapters):
                        continue
                    chapter_num2 += 1
                elif choice == "pl":
                    offset1 = 0
                    if chapter_num1 == 1:
                        continue
                    chapter_num1 -= 1
                elif choice == "pr":
                    offset2 = 0
                    if chapter_num2 == 0:
                        continue
                    chapter_num2 -= 1
                elif choice == "sl":
                    offset1 += page_size
                elif choice == "sr":
                    offset2 += page_size
                elif choice == "jl":
                    chapter_num1 = int(doc2_mapping.get(
                        str(chapter_num2), chapter_num1))
                elif choice == "jr":
                    chapter_num2 = int(doc1_mapping.get(
                        str(chapter_num1), chapter_num2))
                elif choice == "s":
                    skip = True
                    break
                elif choice == "m":
                    break
                else:
                    sys.exit()

        if skip:
            continue

        langs = set([d.lang for d in docs])

        if not args.single and len(langs) == 1:
            continue

        for lang in langs:
            doc_path = str(
                local_document_reader.path(
                    document_id=document_id,
                    lang=lang,
                )
            )

            if lang in accepted:
                shutil.rmtree(doc_path)
            else:
                try:
                    shutil.move(
                        doc_path,
                        doc_path.replace("review", "mistakes"),
                    )
                except Exception:
                    pass


if __name__ == "__main__":
    main()
