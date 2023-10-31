from argparse import ArgumentParser
import logging
import os
import json
import datetime

from src.language import get_language_code
from src.scrapers import (
    ProjectGutenbergScraper,
    InternetArchiveScraper,
    Query,
    parse_doc_index,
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
    parser.add_argument("--rows", type=int, default=50)
    parser.add_argument("--num-pages", type=int, default=1)
    (args, _) = parser.parse_known_args()
    parser.add_argument(
        "--output",
        type=str,
        default=f"source={args.source}/lang={get_language_code(str(args.language))}",
    )
    args = parser.parse_args()

    group = args.group
    group_id = args.group_id

    scraper = None
    if args.source == "internet_archive":
        scraper = InternetArchiveScraper()
    elif args.source == "project_gutenberg":
        scraper = ProjectGutenbergScraper()

    del args.group
    del args.group_id
    del args.source

    query = Query(
        from_date=args.from_date,
        to_date=args.to_date,
        language=args.language,
        num_pages=args.num_pages,
        licenseurl=args.licenseurl,
        rows=args.rows,
        output=args.output,
    )

    try:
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

        raw_index_dir = f"data/raw/{args.output}"
        os.makedirs(raw_index_dir, exist_ok=True)
        with open(
            f"{raw_index_dir}/{datetime.datetime.now()}.json",
            "w",
        ) as f:
            try:
                f.write(
                    json.dumps(
                        [rdi.__dict__ for rdi in raw_doc_indices],
                        indent=2,
                        default=str,
                    )
                )
            except Exception as e:
                print(e)

        logging.info(f"Found {len(raw_doc_indices)} documents")
        for raw_doc_index in raw_doc_indices:
            try:
                doc_index = scraper.convert_raw_index(
                    raw_doc_index,
                    group=group,
                    group_id=group_id,
                )
                parse_doc_index(
                    doc_index,
                    (
                        f"data/index/{args.output}"
                        f"/group={group}/group_id={group_id}"
                        f"/document_id={doc_index.id}"
                    ),
                    cache=not args.disable_cache,
                )

            except Exception:
                logging.exception("Failed to parse '%s'")

    except Exception as e:
        logging.info(e)


if __name__ == "__main__":
    main()
