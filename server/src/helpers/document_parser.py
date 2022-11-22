import logging
from typing import Any, Dict, List, Optional, Union

from util.string import clean

try:
    from typing import Literal
except ImportError:
    from typing_extensions import Literal

import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup
from pydantic import BaseModel, Field
from services import DictionaryService, Definition
from helpers import Lemmatizer


Language = Union[Literal["en-us"], Literal["es-ar"]]


class DocumentOverview(BaseModel, allow_population_by_field_name=True):
    id: Optional[str]
    title: str
    lang: str
    num_chapters: int = Field(alias="numChapters")
    identifier: Optional[Any]
    creator: Optional[Any]

    class IndexEntry(BaseModel, allow_population_by_field_name=True):
        chapter_num: int = Field(alias="chapterNum")
        num_characters: int = Field(alias="numCharacters")
        title: Optional[str]

    index: List[IndexEntry]


class Document(DocumentOverview):
    chapters: Dict[str, str]


def chapter_to_str(chapter):
    soup = BeautifulSoup(chapter.get_body_content(), "html.parser")
    text = [para.get_text() for para in soup.find_all("p")]
    return " ".join(text)


class DocumentParser:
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
        book = epub.read_epub(document_path)

        # Chapters
        chapters = list(book.get_items_of_type(ebooklib.ITEM_DOCUMENT))

        chapter_titles = [None if c.title == "" else c.title for c in chapters]

        if start_chapter:
            chapters = chapters[start_chapter:]
        if n_chapters:
            chapters = chapters[0:n_chapters]

        chapters = [chapter_to_str(item) for item in chapters]
        chapters = [
            c.strip().strip('"') for c in chapters if c.strip().strip('"') != ""
        ]

        # Index
        index = [
            DocumentOverview.IndexEntry(
                chapter_num=i + 1, num_characters=len(c), title=title
            )
            for i, (c, title) in enumerate(zip(chapters, chapter_titles))
        ]

        chapters = {(i + 1): c for i, c in enumerate(chapters)}

        # Title
        (title, *_) = next(iter(book.get_metadata("DC", "title") or (None)), None)
        identifier = book.get_metadata("DC", "identifier")
        creator = book.get_metadata("DC", "creator")

        return Document(
            lang=lang,
            chapters=chapters,
            title=title,
            num_chapters=len(chapters),
            identifier=identifier,
            creator=creator,
            index=index,
        )

    @classmethod
    def compare(cls, section: List[str], definitions: List[Definition]) -> int:
        section_words = set(section)

        section_definition_words = []
        for definition in definitions:
            section_definition_words = section_definition_words + definition.words

        section_definitions = set(section_definition_words)

        # Unique in common / # unique in first chapter
        return (
            len(section_words)
            - len(
                section_words.union(section_definitions).symmetric_difference(
                    section_definitions
                )
            )
        ) / len(section_words)

    @classmethod
    def match(
        cls, doc1: Document, doc2: Document, from_lang: str, to_lang: str
    ) -> Dict[str, str]:
        chapter_map = dict()
        mapped_chapters = set()

        dictionary_service = DictionaryService(from_lang=from_lang, to_lang=to_lang)
        lemmatizer = Lemmatizer(from_lang)

        doc1_sections = [
            (
                c_id,
                lemmatizer.lemmatize(c),
            )
            for c_id, c in doc1.chapters.items()
        ]
        doc2_section_definitions = [
            (
                c_id,
                dictionary_service.translate_section(c),
            )
            for c_id, c in doc2.chapters.items()
        ]

        for (chapter1_id, chapter1) in doc1_sections:
            best_match_score = -1
            best_matching_chapter_id = None
            for (chapter2_id, chapter2_definitions) in doc2_section_definitions:
                # Score match
                score = cls.compare_section(chapter1, chapter2_definitions)

                logging.info(f"Score {chapter1_id} / {chapter2_id}: {score}")

                if score > best_match_score:
                    best_match_score = score
                    best_matching_chapter_id = chapter2_id

            if best_matching_chapter_id in mapped_chapters:
                logging.error(
                    f"Matched a chapter to two source chapters: {chapter1_id} -> {best_matching_chapter_id}"
                )

            mapped_chapters.add(best_matching_chapter_id)
            chapter_map.update({chapter1_id: best_matching_chapter_id})

        return chapter_map
