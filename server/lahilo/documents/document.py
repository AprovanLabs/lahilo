import logging
from typing import Any, Dict, List, Optional, Union, Tuple
from collections import defaultdict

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


class DocumentOverview(
    BaseModel,
    extra=Extra.ignore,
    allow_population_by_field_name=True,
):
    id: Optional[str]
    title: str
    lang: str
    num_chapters: int = Field(alias="numChapters")
    identifier: Optional[Any]
    creator: Optional[Any]
    file_name: Optional[str] = Field(alias="fileName")
    url: Optional[str]
    subjects: List[str] = Field(default_factory=list)
    difficulty: Optional[Union[Literal[0], Literal[1], Literal[2]]]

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
    return "\n".join(text)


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
            creator=creator,
            index=index,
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
        return map_consecutive_similarity(chapter_similarity_map)
