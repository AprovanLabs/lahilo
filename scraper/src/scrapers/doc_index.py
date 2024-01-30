import logging
import os
import json
from glob import glob
from typing import List, Tuple
import shutil

import requests

from lahilo.documents import DocumentIndex


def download_doc(
    url: str,
    document_dir: str,
    file_name: str = "document.epub",
):
    try:
        logging.info("Downloading '%s'", url)
        r = requests.get(url, allow_redirects=True)

        if r.status_code != 200:
            raise Exception(f"Failed to download '{url}'")

        open(f"{document_dir}/{file_name}", "wb").write(r.content)
        return True
    except Exception:
        if os.path.exists(document_dir):
            os.rmdir(document_dir)
        logging.exception("Failed to download '%s'")
        return False


def parse_doc_index(
    doc_index: DocumentIndex,
    document_dir: str,
    cache: bool = True,
):
    os.makedirs(document_dir, exist_ok=True)

    if not cache:
        shutil.rmtree(document_dir)

    if not cache or not os.path.exists(f"{document_dir}/document.epub"):
        if not download_doc(doc_index.url, document_dir):
            return

    with open(f"{document_dir}/index.json", "w+") as f:
        f.write(
            json.dumps(
                doc_index.dict(by_alias=True),
                indent=2,
                default=str,
            )
        )


def read_document_indices(
    input_pattern: str,
) -> List[Tuple[DocumentIndex, str]]:
    logging.info("Reading document indices from '%s'", input_pattern)
    document_indices = []
    for path in glob(input_pattern):
        source = path.split("source=")[1].split("/")[0]
        with open(path, "r") as f:
            document_indices.append(
                (
                    DocumentIndex(**json.load(f)),
                    source,
                )
            )

    return document_indices
