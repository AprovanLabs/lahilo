from pathlib import Path
from functools import lru_cache
from typing import ClassVar, Optional, List, Tuple, Union, Literal
import json
import glob

from pydantic import BaseModel, Field

from .partitioned_file import PartitionedFile
from .document import get_group_and_group_id_from_document_id


class DocumentIndex(BaseModel, allow_population_by_field_name=True):
    id: Optional[str]
    title: str
    lang: str
    author: str
    group: str
    group_id: str = Field(alias="groupId")
    description: Optional[str] = None
    url: Optional[str]
    format: Union[
        Literal["application/epub+zip"], Literal["text/html"]
    ] = "application/epub+zip"
    file_name: str = Field(alias="fileName", default="document.epub")
    subjects: List[str] = Field(default_factory=list)
    difficulty: Optional[Union[Literal[0], Literal[1], Literal[2]]] = None
    popularity: Optional[Union[Literal[0], Literal[1], Literal[2]]] = None
    license: Optional[str] = None


class DocumentIndexFile(PartitionedFile):
    file_name: ClassVar[str] = "index.json"

    group: Optional[str]
    group_id: Optional[str]
    document_id: Optional[str]


class DocumentImportReader:
    def get_index(self, *, document_id: str) -> List[DocumentIndex]:
        raise NotImplementedError()

    def get_all(
        self,
        group: Optional[str] = None,
        group_id: Optional[str] = None,
    ) -> List[DocumentIndex]:
        raise NotImplementedError()


class LocalDocumentImportReader(DocumentImportReader):
    document_index_dir: str

    def __init__(self, document_dir: str = None, filter: str = None):
        self.document_dir = (
            document_dir or Path(__file__).parent.absolute() / "../data/index"
        )
        self._filter = filter

    @lru_cache(maxsize=20)
    def get_index(self, *, document_id: str) -> str:
        group, group_id = get_group_and_group_id_from_document_id(document_id)

        local_path = (
            self.document_dir
            / DocumentIndexFile(
                group=group,
                group_id=group_id,
                document_id=document_id,
            ).path()
        )

        with open(local_path, "r") as f:
            document_indices = json.load(f)

        return [DocumentIndex(**di) for di in document_indices]

    def get_all(
        self,
        group: Optional[str] = None,
        group_id: Optional[str] = None,
    ) -> List[Tuple[str, List[DocumentIndex]]]:
        """Get all document indices ready to be processed"""
        local_path = DocumentIndexFile(
            group=group,
            group_id=group_id,
        ).path()
        local_path_re = "**" + local_path.replace("*", "**")

        document_indices = []
        for path in glob.iglob(
            local_path_re,
            root_dir=Path(self.document_dir).resolve(),
            recursive=True,
        ):
            if self._filter and self._filter not in path:
                continue

            document_id = path.split("/")[-2].removeprefix("document_id=")
            indices = self.get_index(document_id=document_id)

            if indices and len(indices) > 0:
                document_indices.append((document_id, indices))

        return document_indices
