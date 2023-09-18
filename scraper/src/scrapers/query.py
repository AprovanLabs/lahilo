from dataclasses import dataclass
from typing import Optional


@dataclass
class Query:
    from_date: int = 1000
    to_date: int = 1900
    language: str = "es"
    num_pages: int = 1
    licenseurl: Optional[str] = None
    rows: Optional[int] = None
    output: Optional[str] = "json"
    title: Optional[str] = None
    author: Optional[str] = None
