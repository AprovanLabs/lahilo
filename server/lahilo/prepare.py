from argparse import ArgumentParser, Namespace
import logging
import os
import subprocess

from lahilo.language import (
    Dictionary,
    SUPPORTED_LANGUAGE_PAIRS,
    SPACY_LANGUAGE_PACKS,
)


def main(**kwargs):
    parser = ArgumentParser(description="Pre-compute translation dictionaries")

    parser.add_argument(
        "--language-pairs",
        type=str,
        help="Supported language_pairs. Semi-colon separated with language pairs using commas",
    )
    parser.add_argument(
        "--skip-language-packs",
        action="store_true",
        help="Skip language packs",
    )
    parser.add_argument(
        "--skip-dictionaries",
        action="store_true",
        help="Skip dictionaries",
    )

    args, _ = parser.parse_known_args(namespace=Namespace(**kwargs))

    # Install supported language packs
    SPACY_INSTALL_COMMAND = ["python3", "-m", "spacy", "download"]

    if not args.skip_language_packs:
        logging.info("Installing language packs")
        for language_pack in SPACY_LANGUAGE_PACKS:
            subprocess.run(SPACY_INSTALL_COMMAND + [language_pack])

    if args.skip_dictionaries:
        return

    language_pairs = []
    if args.language_pairs is not None or os.getenv("LANGUAGE_PAIRS") is not None:
        language_pairs = map(
            lambda x: x.split(","),
            (args.language_pairs or os.getenv("LANGUAGE_PAIRS")).split(";"),
        )
    else:
        for from_lang, to_langs in SUPPORTED_LANGUAGE_PAIRS.items():
            for to_lang in to_langs:
                language_pairs.append((from_lang, to_lang))

    logging.info("Pre-computing dictionaries")
    for from_lang, to_lang in language_pairs:
        logging.info(
            "Loading dictionary: '%s' -> '%s'",
            from_lang,
            to_lang,
        )
        dictionary = Dictionary(
            from_lang=from_lang,
            to_lang=to_lang,
        )
        dictionary.dump()


if __name__ == "__main__":
    main()
