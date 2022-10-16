from typing import Dict, List, Literal, Optional, Union
import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup


Language = Union[Literal["en-us"], Literal["es-ar"]]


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
    ) -> List:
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

        return [c.strip() for c in chapters if c.strip() != ""]
