from dataclasses import dataclass, field
from typing import List, Optional, Union

import requests

from lahilo.documents import DocumentIndex

from src.language import get_language_code
from src.scrapers.query import Query


INTERNET_ARCHIVE_SEARCH_URL = "https://archive.org/advancedsearch.php"


@dataclass
class RawDocumentIndex:
    coverage: Optional[str] = None
    # http://www.biodiversitylibrary.org/permissions, domaine public, Public domain.
    rights: Optional[str] = None
    source: Optional[str] = None
    volume: Optional[str] = None
    type: Optional[str] = None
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

    avg_rating: Optional[str] = None
    members: Optional[str] = None
    name: Optional[str] = None
    reviewdate: Optional[str] = None
    scanningcentre: Optional[str] = None
    stripped_tags: Optional[str] = None


class InternetArchiveScraper:
    def get_search_results(
        self,
        query: Query,
        page_num: int = 1,
    ) -> List[RawDocumentIndex]:
        params = {
            "q": " AND ".join(
                [
                    f"year:[{query.from_date} TO {query.to_date}]",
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
                # "external-identifier",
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
                # "noindex",
                "num_reviews",
                "oai_updatedate",
                "publicdate",
                "publisher",
                # "related-external-id",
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

        response = requests.get(
            INTERNET_ARCHIVE_SEARCH_URL,
            params=params,
        )
        response = response.json()

        return (
            [
                RawDocumentIndex(**di)
                for di in response.get("response", {}).get("docs", [])
            ],
            True,
        )

    def convert_raw_index(
        self,
        raw_document_index: RawDocumentIndex,
        group: str,
        group_id: str,
    ) -> DocumentIndex:
        id = raw_document_index.identifier
        url = f"https://archive.org/download/{id}/{id}.epub"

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
