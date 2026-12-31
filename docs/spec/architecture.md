---
title: Architecture
summary: The parts of Lahilo, what each owns, and how they communicate.
tags: [lahilo]
---

# Architecture

Lahilo is a single-page client in front of a serverless Python API on AWS, fed by an offline pipeline that prepares books. See the [architecture diagram](architecture.excalidraw).

::Embed{of="projects/lahilo/spec/architecture.excalidraw"}

## Parts

| Part | Where | Owns |
| --- | --- | --- |
| Client | `client/` | Screens, paging, vocabulary state, sign-in flow |
| API | `server/lahilo/` | Book access, dictionary lookup, sessions, organizations, access checks |
| Identity | Amazon Cognito, `infra/src/auth.py` | Accounts, sign-in, organization membership |
| Book storage | S3, Glue, Athena, `infra/src/db.py` | Chapter text, metadata, chapter mappings, catalog queries |
| Session storage | DynamoDB, `infra/app.py` | Reading progress and saved words |
| Content pipeline | `scraper/`, `server/lahilo/import.py` | Finding, matching, parsing, aligning, and reviewing books |
| Infrastructure | `infra/` | The AWS stack, written in CDK for Python |

## Client

The client is a React 18 and TypeScript app built with Create React App. React Router handles navigation, TanStack Query 4 handles server data, Amplify 5 handles sign-in, and Tailwind and Radix handle styling. Capacitor 6 wraps the same build for Android and iOS.

| Route | Screen |
| --- | --- |
| `/` | `ExplorePage` |
| `/reader/:documentId` | `ReaderPage` |
| `/orgs/:orgId` | `OrgPage` |
| `/orgs/:orgId/sign-up/:code` | `OrgSignUpPage` |
| `/tutorials/reader`, `/tutorials/install-app` | Tutorials |
| `/account/privacy-policy`, `/account/request-android-account-deletion` | Static pages |

Paging happens entirely in the client. `useDoc` splits chapter text into pages and converts between page numbers and character offsets. `useSession` saves the whole session after each change.

Queries never go stale and are not retried. Session queries are invalidated when the reader leaves the reader route.

On the web, the built files sit in a private S3 bucket behind CloudFront, which answers unknown paths with `index.html`.

## API

The API is one FastAPI app in `server/lahilo/app.py`, adapted to Lambda by Mangum. The same container image runs as three Lambda functions, and API Gateway routes each path to one of them.

- `DocsLambda` serves the catalog, overviews, chapters, health, and reading a single session.
- `DefinitionLambda` serves word lookups and runs one instance at a time.
- `SessionLambda` serves session lists and writes and all organization routes.

Two REST APIs front these functions. The authenticated one requires a Cognito token on every route. The public one exposes only catalog, chapter, definition, and health routes. `client/src/utils/http.ts` picks between them based on whether a session exists.

Inside the server, `DocumentService` reads books through `AwsDocumentReader`, `DictionaryFactory` holds dictionaries in memory, `SessionService` talks to DynamoDB, and `OrgService` talks to Cognito. Details are in [API](platform/api.md).

## Storage

Chapter text and metadata are files in S3. Listing books runs SQL through Athena over a Glue table on the same files. Sessions live in one DynamoDB table. Dictionaries are bundled into the container image. See [Data](platform/data.md).

## Main flows

**Browse.** The client calls `GET /docs`. `DocsLambda` queries Athena and returns a page of books with a cursor for the next page.

**Open a book.** The client fetches the session, the overview, and the current chapter. The server reads the chapter text, looks up the matching chapter number in the mapping file, and returns both texts.

**Look up a word.** The client calls `GET /definitions/{word}`. `DefinitionLambda` answers from its in-memory dictionary.

**Turn a page.** The client sends the full session with `PUT /users/sessions/documents/{id}`, and `SessionLambda` writes it to DynamoDB along with a pointer to the latest session.

**Sign in.** The client redirects to Cognito's hosted UI and returns with an authorization code. Later requests carry the ID token, which API Gateway verifies. See [Authentication](platform/auth.md).

**Publish books.** An operator runs the scraper and importer locally, reviews the results, and syncs the files to S3. See [Content import](platform/content-import.md).

## External services

The pipeline reads from Gutendex, Project Gutenberg, and the Internet Archive. The client loads Google Analytics, Microsoft Clarity, and PostHog and links to an external feedback form. Cognito can federate sign-in to Google.
