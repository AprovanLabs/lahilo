---
title: Content import
summary: The offline pipeline that finds public-domain books, pairs editions, and publishes them.
tags: [lahilo]
---

# Content import

An operator runs the pipeline by hand. `scraper/` finds and pairs books, `server/lahilo/import.py` prepares them, and `infra/Makefile` publishes them.

| Step | Command | Result |
| --- | --- | --- |
| 1. Find | `make scrape` in `scraper/` | Candidate books in one language |
| 2. Match | `make match` | An edition in a second language for each |
| 3. Combine | `make combine` | One index per work in the server's data folder |
| 4. Import | `python3 -m lahilo.import --all --review --two-or-more --disable-download` in `server/` | Chapters, metadata, and mappings under review |
| 5. Review | `make review` in `scraper/` | Accepted books in `data/documents` |
| 6. Publish | `make sync` in `infra/` | Files in S3 and refreshed Athena partitions |

## Finding books

`scraper/src/main.py` searches Project Gutenberg through Gutendex by default, or the Internet Archive with `--source internet_archive`. The default range is the years 1000 to 1900, and books go into the `public:public-domain` collection.

The Gutenberg source asks only for books not under copyright. It derives popularity from download counts: 0 below 100, 1 below 300, and 2 otherwise. It attaches the Project Gutenberg license text.

The Internet Archive source asks for items with a Creative Commons license URL, sorted by downloads.

Each EPUB is downloaded beside an `index.json`. Neither source sets a difficulty.

## Matching editions

`scraper/src/match.py` searches the same source in the target language. Candidates must have the same set of words in the author name. Titles are compared with the multilingual sentence encoder, and the best score above 0.35 wins. The match takes on the first book's id.

The scraper's Makefile scrapes English and matches to Spanish.

## Combining

`scraper/src/combine.py` groups entries by id, writes the list to `server/lahilo/data/index/`, and moves the EPUBs to `server/lahilo/data/review/`.

## Importing

`DocumentImportService` downloads EPUBs unless `--disable-download` is given, parses them, and writes one text file per chapter. `--two-or-more` skips works with a single edition, and `--filter` limits the run to matching paths. A failure on one work is logged and the run continues.

`EpubDocumentParser` splits chapters at the EPUB's navigation points. A section without navigation points becomes one chapter titled by its first heading. Links and elements classed `num` are removed, and empty chapters are dropped.

For each pair of editions the importer skips the pair if either has more than 250 chapters or the counts differ by more than 100. It aligns from the shorter edition to the longer, reversing when only the other direction has a dictionary, and writes the mapping for both directions. See [Translation and dictionaries](translation.md).

Other flags rerun one part: `--mapping`, `--meta`, `--write`, and `--write-index`.

## Reviewing

`scraper/src/review.py` is a terminal tool that shows two editions side by side. The reviewer can page through either side, jump to the mapped chapter, accept, skip, mark a mistake, or delete one side. Accepted editions are copied to `data/documents`. Editions left unaccepted move to `data/mistakes`. `make review-single` covers works with one edition, and `make deduplicate` lists imported titles to help spot duplicates.

## Publishing

`server/lahilo/data/scripts/sync-s3-documents.sh` uploads JSON and text files newer than a local checkpoint file. It encodes colons in paths as `%3A` so Athena can read the partitions. EPUB files are not uploaded. `make sync` then runs `MSCK REPAIR TABLE documents`.
