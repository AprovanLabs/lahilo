import logging
from typing import Any, Dict, List, Optional, Union, Tuple
from collections import defaultdict
import re

try:
    from typing import Literal
except ImportError:
    from typing_extensions import Literal

import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup
from pydantic import BaseModel, Field, Extra

from lahilo.language import Dictionary, Lemmatizer, GlossaryComparator
from lahilo.language.similarity import map_consecutive_similarity
from lahilo.util import clean


Language = Union[
    Literal["en-us"],
    Literal["es-es"],
    Literal["es-es"],
    Literal["fr-fr"],
]


def get_group_and_group_id_from_document_id(
    document_id: str,
) -> Tuple[str, str]:
    group, *rest = document_id.split(":")
    group_id = ":".join(rest[0:-1])

    return group, group_id


def get_lang_and_variant_from_lang(
    lang: str,
) -> Tuple[str, str]:
    lang_, variant = lang.split("-")
    return lang_, variant


def get_document_type_from_path(path: str) -> str:
    return path.split(".")[-1]


class DocumentOverview(
    BaseModel,
    extra=Extra.ignore,
    allow_population_by_field_name=True,
):
    id: Optional[str]
    group: Optional[str]
    group_id: Optional[str] = Field(alias="groupId")
    title: str
    lang: str
    num_chapters: Optional[int] = Field(alias="numChapters")
    identifier: Optional[Any]
    creator: Optional[Any]
    file_name: Optional[str] = Field(alias="fileName")
    url: Optional[str]
    author: Optional[str] = None
    subjects: List[str] = Field(default_factory=list)
    difficulty: Optional[Union[Literal[0], Literal[1], Literal[2]]]
    license: Optional[str] = None
    popularity: Optional[Union[Literal[0], Literal[1], Literal[2]]] = None

    class IndexEntry(BaseModel, allow_population_by_field_name=True):
        chapter_num: int = Field(alias="chapterNum")
        num_characters: int = Field(alias="numCharacters")
        title: Optional[str]

    index: Optional[List[IndexEntry]]
    to_langs: Optional[List[str]] = Field(alias="toLangs")


class Document(DocumentOverview):
    chapters: Optional[Dict[str, str]]


def get_nav_index(book):
    try:
        nav_entries = list(book.get_items_of_type(ebooklib.ITEM_NAVIGATION))

        soup = BeautifulSoup(nav_entries[0].get_content(), "xml")
        nav_points = soup.find_all("navPoint")

        nav_index = {}
        for np in nav_points:
            nav_content = np.find("content")

            if nav_content is None:
                continue

            nav_src = nav_content.get("src")

            if nav_src is None:
                continue

            section_id, link, *_ = nav_src.split("#") + [
                None,
                None,
            ]

            if section_id not in nav_index:
                nav_index[section_id] = []

            nav_index[section_id].append((link, np.find("text").get_text()))

        return nav_index
    except Exception:
        return {}


def remove_unwanted_els(soup):
    for unwanted_selector in ["a", ".num"]:
        unwanted = soup.select(unwanted_selector)

        if not unwanted or len(unwanted) == 0:
            continue

        for un in unwanted:
            un.extract()


def clean_section(elements) -> str:
    text = [el.get_text() for el in elements]
    text = "\n".join([t.strip() for t in text])
    text = re.sub(r"\n\n+", "\n", text).strip()
    return "\n".join([t for t in text.split("\n") if clean(t) != ""])


def parse_section_single(section) -> Tuple[str, str]:
    soup = BeautifulSoup(section.get_body_content(), "html.parser")
    remove_unwanted_els(soup)

    section_title = None
    if soup.h1 is not None:
        section_title = soup.h1.get_text().strip()

    elements = soup.find_all(recursive=False)
    return (
        clean_section(elements),
        section_title if section_title and section_title != "" else None,
    )


def parse_section(
    section, nav_entries: List[Tuple[str, str]] = None
) -> List[Tuple[str, str]]:
    if nav_entries is None:
        nav_entries = []

    soup = BeautifulSoup(section.get_body_content(), "html.parser")
    remove_unwanted_els(soup)

    # Recursively look at sections in
    chapters = []
    for nav_link, nav_label in reversed(nav_entries):
        elements = soup.select(f"#{nav_link}")

        if elements is None or len(elements) == 0:
            continue

        elements = elements[0].find_all_next()
        chapters.append((clean_section(elements), nav_label))

        # Remove unused section
        for el in elements:
            try:
                el.extract()
            except Exception:
                pass

    return list(reversed(chapters))


class DocumentParser:
    def __init__(
        self,
        from_lang: str,
        to_lang: str,
        *,
        dictionary: Optional[Dictionary] = None,
    ):
        self._from_lang = from_lang
        self._to_lang = to_lang

        self._lemmatizer = Lemmatizer(self._from_lang)
        self._dictionary = dictionary or Dictionary(
            from_lang=self._from_lang, to_lang=self._to_lang
        )
        self._glossary_comparator = GlossaryComparator(
            self._dictionary,
        )

    @classmethod
    def parse(
        cls,
        document_path: str,
        lang: Optional[Language] = "en-us",
        start_chapter: int = 0,
        n_chapters: Optional[int] = None,
    ) -> Document:
        """Convert EPUB into list of strings, by chapter

        Args:
            document_path (str): File path
            lang (Language): Language

        Returns:
            List: List of strings
        """
        return EpubDocumentParser().parse(
            document_path,
            lang=lang,
            start_chapter=start_chapter,
            n_chapters=n_chapters,
        )

    def _similarity_map(
        self,
        doc1: Document,
        doc2: Document,
    ) -> Dict[str, str]:
        """
        Match values between sections in two documents

        Args:
            doc1 (Document): First document in original language
            doc2 (Document): Second document in target language

        Returns:
            Dict: Mapping of chapter ids from doc1 to chapter ids from doc2 and their score
        """
        chapter_score_map = defaultdict(dict)

        for ch1_id in doc1.chapters.keys():
            for ch2_id in doc2.chapters.keys():
                # Score match
                score = self._glossary_comparator.compare(
                    doc1.chapters[ch1_id],
                    doc2.chapters[ch2_id],
                )

                logging.info(f"Score {ch1_id} / {ch2_id}: {score}")
                chapter_score_map[ch1_id].update(**{ch2_id: score})

        return chapter_score_map

    def match(
        self,
        doc1: Document,
        doc2: Document,
    ) -> Dict[str, str]:
        """
        Match sections between two documents

        Args:
            doc1 (Document): First document in original language
            doc2 (Document): Second document in target language

        Returns:
            Dict: Mapping of chapter ids from doc1 to chapter ids from doc2
        """
        chapter_similarity_map = self._similarity_map(doc1, doc2)

        # REMOVE: Left in-place for morally reprehensible reasons
        import json

        with open(
            f"/Users/Jacob/Documents/Aprovan/lahilo/server/{doc1.title}-{doc1.lang}-{doc2.lang}-similarity-map.json",
            "w",
        ) as f:
            f.write(json.dumps(chapter_similarity_map))

        return map_consecutive_similarity(chapter_similarity_map)


class EpubDocumentParser:
    @classmethod
    def parse(
        cls,
        document_path: str,
        lang: Optional[Language] = "en-us",
        start_chapter: int = 0,
        n_chapters: Optional[int] = None,
    ) -> Document:
        book = epub.read_epub(document_path)
        nav_index = get_nav_index(book)
        sections = list(book.get_items_of_type(ebooklib.ITEM_DOCUMENT))

        chapters = []
        for section in sections:
            section_id = section.get_name()

            # Parse document as single chapter
            if section_id not in nav_index:
                chapters.append(parse_section_single(section))
                continue

            for chapter, chapter_title in parse_section(
                section,
                nav_index.get(section_id),
            ):
                chapters.append((chapter, chapter_title))

        if start_chapter:
            chapters = chapters[start_chapter:]
        if n_chapters:
            chapters = chapters[0:n_chapters]

        chapters = [
            (c[0].strip().strip('"'), c[1])
            for c in chapters
            if c and c[0] and c[0].strip().strip('"') != ""
        ]

        chapter_titles = [c[1] for c in chapters]
        chapters = [c[0] for c in chapters]

        # Index
        index = [
            DocumentOverview.IndexEntry(
                chapter_num=i + 1, num_characters=len(c), title=title
            )
            for i, (c, title) in enumerate(zip(chapters, chapter_titles))
        ]

        chapters = {(i + 1): c for i, c in enumerate(chapters)}

        # Title
        (title, *_) = next(
            iter(book.get_metadata("DC", "title") or (None)),
            None,
        )
        identifier = book.get_metadata("DC", "identifier")
        creator = book.get_metadata("DC", "creator")

        return Document(
            lang=lang,
            chapters=chapters,
            title=title,
            num_chapters=len(chapters),
            identifier=identifier,
            author=", ".join([a for a, _ in (creator or [])]),
            creator=creator,
            index=index,
        )


class TextDocumentParser:
    @classmethod
    def parse(
        cls,
        document_path: str,
        lang: Optional[Language] = "en-us",
        start_chapter: int = 0,
        n_chapters: Optional[int] = None,
    ) -> Document:
        raw_text = open(document_path, "r").read()
        raise NotImplementedError(raw_text)
