import logging
from typing import Dict, Optional, Union

try:
    from typing import Literal
except ImportError:
    from typing_extensions import Literal

import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup
from pydantic import BaseModel
from services import DictionaryService
from util import clean, is_basic


Language = Union[Literal["en-us"], Literal["es-ar"]]


class Document(BaseModel):
    lang: Language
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
        """Convert EPUB into list og strings, by chapter

        Args:
            document_path (str): File path
            lang (Language): Language

        Returns:
            List: List of strings
        """
        book = epub.read_epub(document_path)
        items = list(book.get_items_of_type(ebooklib.ITEM_DOCUMENT))

        if start_chapter:
            items = items[start_chapter:]
        if n_chapters:
            items = items[0:n_chapters]

        chapters = [chapter_to_str(item) for item in items]
        chapters = [c.strip() for c in chapters if c.strip() != ""]

        return Document(lang=lang, chapters={i: c for i, c in enumerate(chapters)})

    @classmethod
    def _compare_chapter(
        cls, doc1: Document, chapter1_id: str, doc2: Document, chapter2_id: str
    ) -> int:
        chapter1_words = set(
            [
                clean(w)
                for w in doc1.chapters.get(chapter1_id).split(" ")
                if not is_basic(w)
            ]
        )

        chapter2_original_words = set(
            [
                clean(w)
                for w in doc2.chapters.get(chapter2_id).split(" ")
                if not is_basic(w)
            ]
        )

        dictionary_service = DictionaryService(from_lang=doc2.lang, to_lang=doc1.lang)

        chapter2_words = set()
        for original_word in chapter2_original_words:
            definitions = dictionary_service.translate(original_word)

            if definitions is None:
                chapter2_words.add(original_word)
                continue

            for definition in definitions:
                for word in definition.words:
                    if is_basic(word):
                        continue

                    chapter2_words.add(clean(word))

        # # unique in common / # unique in first chapter
        return (
            len(chapter1_words)
            - len(
                chapter1_words.union(chapter2_words).symmetric_difference(
                    chapter2_words
                )
            )
        ) / len(chapter1_words)

    @classmethod
    def match(cls, doc1: Document, doc2: Document) -> Dict[str, str]:
        chapter_map = dict()
        mapped_chapters = set()

        for chapter1_id in doc1.chapters.keys():
            best_match_score = -1
            best_matching_chapter_id = None
            for chapter2_id in doc2.chapters.keys():
                # Score match
                score = cls._compare_chapter(doc1, chapter1_id, doc2, chapter2_id)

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
