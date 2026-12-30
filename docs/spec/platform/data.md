---
title: Data
summary: How books, chapter mappings, sessions, and organizations are stored.
tags: [lahilo]
---

# Data

## Identifiers

A document id has the form `group:groupId:name`, for example `public:demo:the_odyssey`. All editions of one work share the id. The prefix lets the server find and authorize a book without a lookup table.

A language code such as `es-es` splits into a language and a variant in storage paths.

## Book files

Books live under the `documents/` prefix of a private S3 bucket. `server/lahilo/documents/document_reader.py` defines the layout.

```text
documents/group=<group>/group_id=<id>/lang=<lang>/variant=<variant>/document_id=<id>/
  document.epub
  info=metadata/meta.json
  section_type=chapter/section_id=<n>/excerpt.txt
  to_lang=<lang>/to_variant=<variant>/to_lang_meta.json
```

`meta.json` is one JSON object with snake_case fields: `id`, `title`, `lang`, `author`, `group`, `group_id`, `description`, `url`, `format`, `file_name`, `subjects`, `difficulty`, `popularity`, `license`, `num_chapters`, `index`, and `to_langs`. Each index entry has `chapter_num`, `num_characters`, and `title`.

`excerpt.txt` is the plain text of one chapter. The reader accepts it plain or gzipped.

`to_lang_meta.json` holds `{"mapping": {"1": "3", "2": "4"}}`, from chapter numbers in this edition to chapter numbers in the other.

`difficulty` and `popularity` are each 0, 1, 2, or empty.

The groups in use are `public` and `orgs`. Known public collections are `demo` and `public-domain`.

## Catalog

The Glue database `lahilo_<environment>` has an external `documents` table over those metadata files, partitioned by the path segments. New books become visible after `MSCK REPAIR TABLE documents`.

The catalog query filters by language, variant, difficulty, and group. When a translation language is given, it keeps books whose `to_langs` contains it or has exactly one entry. The query has no sort order.

Athena queries are capped at about 2 GB scanned, and their results expire after one day.

## Sessions

One DynamoDB table with string keys `PK` and `SK` holds all sessions. It is provisioned at one read and one write unit.

| PK | SK | Contents |
| --- | --- | --- |
| `session#<user>` | `from_lang#<from>#to_lang#<to>#document_id#<id>` | Progress, vocabulary, and a copy of the book's metadata |
| `latest-session#<user>` | `latest` | Pointer to the last written session and `last_updated` |

Each vocabulary entry is stored as `[token, clean, character_num, num_encounters]`. Older entries without the count are read as one encounter.

Every save overwrites both items. There is no delete operation and no conflict detection, so the last write wins.

`make bulk` in `server/` rewrites existing sessions with fresh book metadata.

A Glue view named `sessions` exposes the table to Athena through a connector. The API does not use it.

## Organizations

Each organization is a Cognito user group. The group name is its id, and its description holds five lines: name, description, two colors separated by a space, image URL, and sign-up code.

## Dictionaries

Source dictionaries and their prebuilt pickled form are committed in `server/lahilo/resources/`. See [Translation and dictionaries](translation.md).

## Sample data

The repository includes sample editions of The Odyssey in English, Spanish, and French and The Divine Comedy in English and Spanish under `server/lahilo/data/documents/`. The container image leaves them out.
