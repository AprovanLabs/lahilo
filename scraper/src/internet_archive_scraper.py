from argparse import ArgumentParser
from dataclasses import dataclass, field
from typing import List, Optional, Literal, Union
import datetime
import logging
import os
import json

import requests

logging.getLogger().setLevel(logging.INFO)

ARCHIVE_ORG_SEARCH_URL = "https://archive.org/advancedsearch.php"


@dataclass
class Query:
    from_date: int = 1000
    to_date: int = 1900
    language: str = "Spanish"
    licenseurl: str = "http://creativecommons.org"
    output: str = "json"
    rows: int = 50
    num_pages: int = 1


@dataclass
class RawDocumentIndex:
    coverage: Optional[str]
    # http://www.biodiversitylibrary.org/permissions, domaine public, Public domain.
    rights: Optional[str]
    source: Optional[str]
    volume: Optional[str]
    type: Optional[str]

    avg_rating: Optional[str]
    members: Optional[str]
    name: Optional[str]
    reviewdate: Optional[str]
    scanningcentre: Optional[str]
    stripped_tags: Optional[str]

    backup_location: Optional[str] = None
    btih: Optional[str] = None
    call_number: Optional[str] = None
    contributor: Optional[str] = None
    creator: Optional[str] = None
    date: Optional[str] = None
    language: Optional[str] = None
    licenseurl: Optional[str] = None
    mediatype: Optional[str] = None
    publicdate: Optional[str] = None
    description: Optional[str] = None
    publisher: Optional[str] = None
    subject: Optional[Union[str, List[str]]] = None
    title: Optional[str] = None
    identifier: Optional[str] = None
    imagecount: int = 0
    foldoutcount: str = 0
    downloads: int = 0
    item_size: int = 0
    month: int = 0
    week: int = 0
    year: int = 0
    collection: Optional[List] = field(default_factory=list)
    format: Optional[List] = field(default_factory=list)
    indexflag: Optional[List] = field(default_factory=list)
    oai_updatedate: Optional[List] = field(default_factory=list)


@dataclass
class DocumentIndex:
    id: str
    title: str
    lang: str
    author: str
    group: str
    groupId: str
    url: Optional[str]
    format: Union[Literal["application/epub+zip"], Literal["text/html"]]
    difficulty: Optional[Union[Literal[0], Literal[1], Literal[2]]]
    description: Optional[str] = None
    file_name: str = "document.epub"
    subjects: List[str] = field(default_factory=list)


def get_search_results(query: Query, page_num: int = 1):
    params = {
        "q": " AND ".join(
            [
                f"year:[{query.from_date} TO {query.to_date}]"
                f"language:{query.language}",
                f'licenseurl:["{query.licenseurl}/a" TO "{query.licenseurl}/z"]',
            ]
        ),
        "fl[]": [
            "avg_rating",
            "backup_location",
            "btih",
            "call_number",
            "collection",
            "contributor",
            "coverage",
            "creator",
            "date",
            "description",
            "downloads",
            "foldoutcount",
            "format",
            "genre",
            "identifier",
            "imagecount",
            "indexflag",
            "item_size",
            "language",
            "licenseurl",
            "mediatype",
            "members",
            "month",
            "name",
            "num_reviews",
            "oai_updatedate",
            "publicdate",
            "publisher",
            "reviewdate",
            "rights",
            "scanningcentre",
            "source",
            "stripped_tags",
            "subject",
            "title",
            "type",
            "volume",
            "week",
            "year",
        ],
        "sort[]": [
            "downloads desc",
            "",
            "",
        ],
        "rows": query.rows,
        "page": page_num,
        "output": "json",
    }

    response = requests.get(ARCHIVE_ORG_SEARCH_URL, params=params)
    logging.info("response", response.data)
    response = response.json()

    return response.get("response", {}).get("docs")


def get_language_code(language: str):
    if language.lower() == "spanish" or language.lower() == "es":
        return "es-es"
    if language.lower() == "english" or language.lower() == "en":
        return "en-us"

    return language


def map_raw_document_index_to_document_index(
    raw_document_index: RawDocumentIndex,
    group: str,
    group_id: str,
    url: str,
) -> DocumentIndex:
    return DocumentIndex(
        id=":".join(
            [
                group,
                group_id,
                raw_document_index.identifier,
            ]
        ),
        title=f"{raw_document_index.title} ({raw_document_index.volume})"
        if raw_document_index.volume
        else raw_document_index.title,
        lang=get_language_code(raw_document_index.language),
        author=raw_document_index.creator,
        group=group,
        groupId=group_id,
        url=url,
        format="application/epub+zip",
        subjects=raw_document_index.subject
        if isinstance(raw_document_index.subject, list)
        else [],
        difficulty=None,
    )


def download_doc(url: str, document_dir: str):
    try:
        logging.info("Downloading '%s'", url)
        r = requests.get(
            url,
            allow_redirects=True,
            timeout=(2, 2),
        )

        if r.status_code != 200:
            raise Exception(f"Failed to download '{url}'")

        open(f"{document_dir}/document.epub", "wb").write(r.content)
        return True
    except Exception:
        if os.path.exists(document_dir):
            os.rmdir(document_dir)
        logging.exception("Failed to download '%s'")
        return False


def main():
    parser = ArgumentParser()
    parser.add_argument("--group", type=str, default="public")
    parser.add_argument("--group-id", type=str, default="public-domain")
    parser.add_argument("--from-date", type=int, default=1000)
    parser.add_argument("--to-date", type=int, default=1900)
    parser.add_argument("--language", type=str, default="Spanish")
    parser.add_argument("--licenseurl", type=str, default="http://creativecommons.org")
    parser.add_argument("--rows", type=int, default=50)
    parser.add_argument("--num-pages", type=int, default=1)
    args = parser.parse_args()
    parser.add_argument(
        "--output",
        type=str,
        default=(
            "source=internet_archive_scraper"
            f"/lang={get_language_code(args.language)}"
        ),
    )
    args = parser.parse_args()

    group = args.group
    group_id = args.group_id

    del args.group
    del args.group_id

    query = Query(**args.__dict__)

    try:
        docs = []
        for page_num in range(1, query.num_pages + 1):
            logging.info(f"Getting page {page_num} of {query.num_pages}")
            results = get_search_results(query, page_num)

            if not results or len(results) == 0:
                break

            docs = docs + results

        raw_index_dir = f"data/raw/{args.output}"
        os.makedirs(raw_index_dir, exist_ok=True)
        with open(
            f"{raw_index_dir}/{datetime.datetime.now()}.json",
            "w",
        ) as f:
            f.write(
                json.dumps(
                    docs,
                    indent=2,
                    default=str,
                )
            )

        logging.info(f"Found {len(docs)} documents")
        for di in docs:
            try:
                raw_doc_index = RawDocumentIndex(**di)

                id = raw_doc_index.identifier

                url = f"https://archive.org/download/{id}/{id}.epub"

                doc_index = map_raw_document_index_to_document_index(
                    raw_doc_index,
                    group=group,
                    group_id=group_id,
                    url=url,
                )

                document_dir = f"data/index/{args.output}/document_id={doc_index.id}"
                os.makedirs(document_dir, exist_ok=True)

                if not (
                    download_doc(url, document_dir)
                    or download_doc(url, document_dir)
                    or download_doc(url, document_dir)
                ):
                    continue

                with open(
                    f"{document_dir}/{datetime.datetime.now()}.json",
                    "a",
                ) as f:
                    f.write(
                        json.dumps(
                            doc_index.__dict__,
                            indent=2,
                            default=str,
                        )
                    )
            except Exception:
                logging.exception("Failed to parse '%s'")

    except Exception as e:
        logging.info(e)


if __name__ == "__main__":
    main()
