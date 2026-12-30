---
title: API
summary: Routes, parameters, paging, caching, and configuration of the Lahilo API.
tags: [lahilo]
---

# API

The API is defined in `server/lahilo/app.py` with FastAPI 0.80 and Pydantic 1. It speaks JSON with camelCase field names. Languages are codes such as `es-es`, `en-us`, and `fr-fr`.

## Routes

| Route | Purpose | Public API | Function |
| --- | --- | --- | --- |
| `GET /healthz` | Returns `{"status": "ok"}` | Yes | Docs |
| `GET /docs` | Lists books | Yes | Docs |
| `POST /docs` | Upload, not implemented | Yes | Docs |
| `GET /docs/{document_id}/overview` | One book's metadata and chapter index | Yes | Docs |
| `GET /docs/{document_id}/chapters/{chapter_num}` | Original and translated chapter text | Yes | Docs |
| `GET /definitions/{word}` | Definitions for a word | Yes | Definition |
| `GET /users/sessions` | The caller's sessions for a language pair | No | Session |
| `GET /users/sessions/latest` | The caller's most recent session, without vocabulary | No | Session |
| `GET /users/sessions/documents/{document_id}` | One session with vocabulary and definitions | No | Docs |
| `PUT /users/sessions/documents/{document_id}` | Creates or replaces a session | No | Session |
| `GET /users/orgs` | Organizations the caller belongs to | No | Session |
| `GET /orgs/{org_id}` | One organization | No | Session |
| `POST /orgs/{org_id}/sign-up?code=` | Adds the caller to an organization | No | Session |

The app also defines `GET /`, which redirects to `/healthz`, interactive docs at `/openapi`, and a bulk `GET /definitions` that takes a JSON body. API Gateway routes none of these three.

## Books

Book routes take `fromLang` and `toLang` query parameters.

`GET /docs` also accepts `group` (default `public`), `groupId`, `difficulty`, and `limit` (default 20). Without `groupId` it searches every public collection and applies `toLang` and `difficulty`. With `groupId` it lists that one collection and ignores both. Results leave out `index` and `license`.

Paging uses the `X-Cursor` header in both directions. The response includes it only when more results exist. The cursor holds an Athena query id and a continuation token.

The overview returns a [document](../schema/document.schema.json). `toLang` is required but does not affect the result.

A chapter response is `{"original": "...", "translated": "..."}`. `translated` is null when there is no mapping or the translated text cannot be read. Chapters are numbered from 1.

## Definitions

`GET /definitions/{word}` returns a list of [definitions](../schema/definition.schema.json), or null when the word is unknown. An unsupported language pair is an error.

## Sessions

`GET /users/sessions` needs both `fromLang` and `toLang` and returns each session merged with its book's metadata.

A missing session is returned as null.

`PUT` replaces the whole [session](../schema/session.schema.json). When the body has no `id`, the server first copies in the book's metadata. The `documentId` in the body must match the path. Vocabulary is accepted as objects or as compact arrays and is always stored as arrays.

## Organizations

Organization routes return the [organization](../schema/organization.schema.json) shape. Sign-up returns an empty body on success.

## Caching

`DocumentService` caches overviews, single-collection lists, chapters, and mappings in memory for 60 seconds. The general catalog search is not cached. Dictionaries stay loaded for the life of the process.

## Errors

Most failures, including denied access, a wrong sign-up code, and an unsupported language pair, are raised as plain exceptions and surface as server errors. A failed catalog query is logged and returned as an empty list. The client does not check HTTP status codes.

## Configuration

| Variable | Use |
| --- | --- |
| `DOCUMENT_BUCKET` | S3 bucket holding books |
| `SESSION_TABLE` | DynamoDB table for sessions |
| `ATHENA_DATABASE`, `ATHENA_WORKGROUP`, `ATHENA_OUTPUT_LOCATION` | Catalog queries |
| `USER_POOL_ID` | Enables organization routes |
| `LANGUAGE_PAIRS` | Dictionaries to preload, such as `es-es,en-us;en-us,es-es` |
| `MODE` | `LOCAL` substitutes a fixed user |
| `LOCAL_USER_ID`, `LOCAL_USERNAME`, `LOCAL_USER_GROUPS` | The fixed user in local mode |

The deployed functions do not set `LANGUAGE_PAIRS`, so dictionaries load on first use. For signed-in readers the client sends one throwaway lookup when a book opens to warm that function.
