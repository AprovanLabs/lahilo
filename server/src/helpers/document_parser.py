from typing import Dict, List, Literal, Optional, Union
import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup
from pydantic import BaseModel


Language = Union[Literal["en-us"], Literal["es-ar"]]


class Document(BaseModel):
    lang: Language
    chapters: Dict[str, List[str]]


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
    def _compare_chapter(cls, chapter1: List[str], chapter2: List[str]) -> int:
        return 0

    @classmethod
    def match(cls, doc1: Document, doc2: Document) -> Dict[str, str]:
        chapter_map = dict()
        mapped_chapters = set()

        for chapter1_id, chapter1_contents in doc1.chapters.items():
            best_match_score = 0
            best_matching_chapter = None
            for chapter2_id, chapter2_contents in doc2.chapters.items():
                # Score match
                score = cls._compare_chapter(chapter1_contents, chapter2_contents)

                if score > best_match_score:
                    best_match_score = score
                    best_matching_chapter = chapter2_id

            if chapter2_id in mapped_chapters:
                raise Exception("Matched a chapter to two source chapters")

            chapter_map.add(chapter2_id)
            chapter_map.update(**{chapter1_id: chapter2_id})

        return chapter_map
