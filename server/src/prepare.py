from argparse import ArgumentParser, Namespace
import os
from services import DictionaryService

import subprocess

SPACY_LANGUAGE_PACKS = [
    "es_core_news_sm",
    "en_core_web_sm"
]

def main(**kwargs):
    parser = ArgumentParser(description="Pre-compute language translation dictionaries")

    parser.add_argument(
        "--language-pairs",
        type=str,
        help="Supported language_pairs. Semi-colon separated with language pairs using commas",
    )

    args, _ = parser.parse_known_args(namespace=Namespace(**kwargs))

    # Install supported language packs
    SPACY_INSTALL_COMMAND = ["python", "-m", "spacy", "download"]

    for language_pack in SPACY_LANGUAGE_PACKS:
        subprocess.run(SPACY_INSTALL_COMMAND + [language_pack])

    language_pairs = map(
        lambda x: x.split(","),
        (args.language_pairs or os.getenv("LANGUAGE_PAIRS")).split(";"),
    )

    for from_lang, to_lang in language_pairs:
        dictionary_service = DictionaryService(from_lang=from_lang, to_lang=to_lang)
        dictionary_service.dump()


if __name__ == "__main__":
    main()
