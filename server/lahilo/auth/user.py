from typing import List
from dataclasses import dataclass, field

@dataclass
class User:
    id: int
    username: str
    groups: List[str] = field(default_factory=list)
