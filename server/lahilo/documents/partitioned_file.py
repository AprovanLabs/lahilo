from typing import ClassVar, Type, TypeVar, Optional

from pydantic import BaseModel

Self = TypeVar("Self", bound="PartitionedFile")


def escape_colon(s: str) -> str:
    return s.replace(":", "%3A")


class PartitionedFile(BaseModel):
    file_name: ClassVar[Optional[str]] = None

    def path(self):
        return escape_colon(
            f"{self.parent()}/{self.__class__.file_name or ''}",
        )

    def parent(self):
        prefix = "/".join(
            [f"{name}={value or '*'}" for name, value in self.dict().items()]
        )
        return escape_colon(prefix)

    @classmethod
    def parse(cls: Type[Self], path: str) -> Self:
        parts = [e.split("=") for e in path.split("/")]

        return cls(**{e[0]: e[1] for e in parts if len(e) == 2})
