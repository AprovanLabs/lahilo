from dataclasses import dataclass, field
from typing import List

import requests

from lahilo.documents import DocumentIndex

from src.language import get_language_code
from src.scrapers.query import Query


PROJECT_GUTENBERG_SEARCH_URL = "https://gutendex.com/books/"


@dataclass
class RawDocumentIndex:
    id: str
    title: str

    @dataclass
    class Author:
        name: str
        birth_year: int
        death_year: int

    authors: List[Author]
    translators: List[str]
    subjects: List[str]
    bookshelves: List[str]
    language: str
    languages: List[str]
    copyright: bool = True
    media_type: str = "Text"
    formats: dict = field(default_factory=dict)
    download_count: int = 0

    @property
    def author(self) -> str:
        return ", ".join([a.get("name") for a in (self.authors or [])])


def get_popularity_from_download_count(download_count: int) -> int:
    if download_count < 100:
        return 0
    elif download_count < 300:
        return 1
    else:
        return 2


class ProjectGutenbergScraper:
    def get_search_results(
        self,
        query: Query,
        page_num: int = 1,
    ) -> List[RawDocumentIndex]:
        search = [
            *([query.author] if query.author is not None else []),
            # TODO: Investigate title
            # *([query.title] if query.title is not None else []),
        ]
        search = [
            s.lower().replace(",", " ").strip().replace("  ", " ") for s in search
        ]

        params = {
            "author_start_year": query.from_date,
            "author_end_year": query.to_date,
            "copyright": "false",
            "languages": ",".join([query.language]),
            **({} if page_num == 1 else {"page": page_num}),
            **({} if len(search) == 0 else {"search": " ".join(search)}),
        }

        response = requests.get(
            PROJECT_GUTENBERG_SEARCH_URL,
            params=params,
        )
        response = response.json()

        return (
            [
                RawDocumentIndex(
                    **{
                        **di,
                        "language": query.language,
                    }
                )
                for di in response.get("results", [])
            ],
            response.get("next") is not None,
        )

    def convert_raw_index(
        self,
        raw_document_index: RawDocumentIndex,
        group: str,
        group_id: str,
    ) -> DocumentIndex:
        id = raw_document_index.id
        url = f"https://www.gutenberg.org/cache/epub/{id}/pg{id}.epub"

        return DocumentIndex(
            id=":".join(
                [
                    group,
                    group_id,
                    f"pg{raw_document_index.id}",
                ]
            ),
            title=raw_document_index.title,
            lang=get_language_code(raw_document_index.language),
            author=", ".join(
                [a.get("name") for a in (raw_document_index.authors or [])],
            ),
            group=group,
            groupId=group_id,
            url=url,
            format="application/epub+zip",
            subjects=raw_document_index.subjects,
            difficulty=None,
            popularity=get_popularity_from_download_count(
                raw_document_index.download_count
            ),
            license="This eBook is for the use of anyone anywhere in the United States and most other parts of the world at no cost and with almost no restrictions whatsoever. You may copy it, give it away or re-use it under the terms of the Project Gutenberg License included with this eBook or online at www.gutenberg.org. If you are not located in the United States, you will have to check the laws of the country where you are located before using this eBook. View the full license at https://www.gutenberg.org/policy/license.html",
        )
