from argparse import ArgumentParser
import logging
from pathlib import Path

from lahilo.documents import DocumentIndexFile
from lahilo.language import DictionaryFactory, GlossaryComparator

from src.language import get_language_code
from src.scrapers import (
    InternetArchiveScraper,
    ProjectGutenbergScraper,
    Query,
    parse_doc_index,
    read_document_indices,
)


logging.getLogger().setLevel(logging.INFO)


def main():
    parser = ArgumentParser()
    parser.add_argument(
        "--source",
        type=str,
        default="project_gutenberg",
    )
    parser.add_argument("--group", type=str, default="public")
    parser.add_argument("--group-id", type=str, default="public-domain")
    parser.add_argument("--from-date", type=int, default=1000)
    parser.add_argument("--to-date", type=int, default=1900)
    parser.add_argument("--language", type=str, default="es")
    parser.add_argument("--disable-cache", action="store_true")
    parser.add_argument("--licenseurl", type=str,
                        default="http://creativecommons.org")
    parser.add_argument("--rows", type=int, default=100)
    parser.add_argument("--num-pages", type=int, default=10)

    parser.add_argument("--to-language", type=str, default="en")
    (args, _) = parser.parse_known_args()

    doc_index_path = DocumentIndexFile(
        group=args.group,
        group_id=args.group_id,
    ).path()
    parser.add_argument(
        "--input-pattern",
        type=str,
        default=(
            f"source=*"
            f"/lang={get_language_code(str(args.language))}/{doc_index_path}"
        ),
    )
    args = parser.parse_args()

    dictionary_factory = DictionaryFactory()

    document_indices = read_document_indices(
        f"data/index/{args.input_pattern}")

    for document_index, source in document_indices:
        if document_index.author is None or document_index.author.lower().strip() in [
            "anonymous",
            "unknown",
            "",
        ]:
            continue

        matching_path = Path(
            f"data/index/source={args.source}"
            f"/lang={get_language_code(str(args.to_language))}"
            f"/group={args.group}/group_id={args.group_id}"
            f"/document_id={document_index.id}"
        )
        if not args.disable_cache and matching_path.exists():
            logging.info("Skipping %s", document_index.id)
            continue

        logging.info(
            "Trying %s/%s [ %s ]",
            source,
            document_index.id,
            document_index.title,
        )

        scraper = None
        if source == "internet_archive":
            scraper = InternetArchiveScraper()
        elif source == "project_gutenberg":
            scraper = ProjectGutenbergScraper()

        query = Query(
            from_date=args.from_date,
            to_date=args.to_date,
            language=args.to_language,
            num_pages=args.num_pages,
            licenseurl=args.licenseurl,
            rows=args.rows,
            title=document_index.title,
            author=document_index.author,
        )

        logging.info(f"Querying author: {query.author}")

        raw_doc_indices = []
        for page_num in range(1, query.num_pages + 1):
            logging.info(f"Getting page {page_num} of {query.num_pages}")

            results, is_more = scraper.get_search_results(
                query,
                page_num,
            )

            if not results or len(results) == 0:
                break

            raw_doc_indices = raw_doc_indices + results

            if not is_more:
                break

        logging.info("Found %s results", len(raw_doc_indices))

        # Filter non-matching authors
        raw_doc_indices = [
            rdi
            for rdi in raw_doc_indices
            if set(rdi.author.lower().split())
            == set(document_index.author.lower().split())
        ]

        if len(raw_doc_indices) == 0:
            continue

        from_lang = get_language_code(str(args.language))
        to_lang = get_language_code(str(args.to_language))

        dictionary = dictionary_factory.get(
            from_lang,
            to_lang,
            dict_path=Path(
                "../server/lahilo/resources",
            ).resolve(),
        )
        glossary_comparator = GlossaryComparator(
            dictionary,
            use_translator=True,
        )

        best_document_index, best_match = None, 0
        for raw_doc_index in raw_doc_indices:
            converted_document_index = scraper.convert_raw_index(
                raw_doc_index,
                group=args.group,
                group_id=args.group_id,
            )

            if converted_document_index.url == document_index.url:
                continue

            matching_score = glossary_comparator.compare(
                document_index.title,
                converted_document_index.title,
            )

            logging.info(
                "Score %s/%s (%s): %s",
                source,
                converted_document_index.id,
                converted_document_index.title,
                matching_score,
            )

            # Take best match over 0.35
            if matching_score > 0.35 and ((matching_score - best_match) > 0.01):
                best_document_index = converted_document_index
                best_match = matching_score

        if best_document_index:
            logging.info(
                "Best match: %s/%s (%s) vs (%s)",
                source,
                best_document_index.id,
                best_document_index.title,
                document_index.title,
            )
            best_document_index.id = document_index.id
            parse_doc_index(
                best_document_index,
                (
                    f"data/index/source={args.source}"
                    f"/lang={get_language_code(str(args.to_language))}"
                    f"/group={args.group}/group_id={args.group_id}"
                    f"/document_id={best_document_index.id}"
                ),
                cache=not args.disable_cache,
            )
            continue

        logging.info("No match found")


if __name__ == "__main__":
    main()
