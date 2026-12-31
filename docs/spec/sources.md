---
title: Sources
summary: The repository paths each page of this knowledge base rests on.
tags: [lahilo]
---

# Sources

Paths are relative to the root of the AprovanLabs/lahilo repository at commit `dc4809e`. Each claims file rests on the same sources as its page.

## Overview

[overview.md](overview.md)

- `README.md`
- `client/public/index.html`
- `client/src/pages/tutorials/reader/ReaderTutorial.tsx`
- `client/src/models/language.ts`
- `client/src/layouts/SimpleLayout.tsx`
- `server/lahilo/language/dictionary.py`
- `server/lahilo/session/session_service.py`
- `scraper/pyproject.toml`

## Exploring books

[features/explore.md](features/explore.md)

- `client/src/pages/explore/ExplorePage.tsx`
- `client/src/components/Docs.tsx`
- `client/src/components/LanguageSelectBar.tsx`
- `client/src/components/LanguageSelect.tsx`
- `client/src/hooks/useDocs.ts`
- `client/src/hooks/useSessions.ts`
- `client/src/hooks/useCursor.ts`
- `client/src/hooks/useCursorQuery.ts`
- `client/src/index.tsx`
- `server/lahilo/app.py`
- `server/lahilo/documents/document_reader.py`

## Reading

[features/reader.md](features/reader.md)

- `client/src/pages/reader/ReaderPage.tsx`
- `client/src/components/Page.tsx`
- `client/src/components/Controls.tsx`
- `client/src/components/PageTurner.tsx`
- `client/src/hooks/useDoc.ts`
- `client/src/hooks/useSession.ts`
- `client/src/hooks/useSwipe.ts`
- `client/src/index.tsx`
- `server/lahilo/documents/document_service.py`

## Vocabulary

[features/vocabulary.md](features/vocabulary.md)

- `client/src/hooks/useVocab.ts`
- `client/src/hooks/useSession.ts`
- `client/src/components/VocabTooltip.tsx`
- `client/src/components/VocabSheet.tsx`
- `client/src/components/DefinitionText.tsx`
- `client/src/components/Token.tsx`
- `client/src/components/Page.tsx`
- `client/src/pages/reader/ReaderPage.tsx`
- `client/src/utils/string.ts`
- `server/lahilo/app.py`
- `server/lahilo/language/dictionary.py`

## Organizations

[features/organizations.md](features/organizations.md)

- `client/src/pages/orgs/:orgId/OrgPage.tsx`
- `client/src/pages/orgs/:orgId/signUp/index.tsx`
- `client/src/components/OrgBanner.tsx`
- `client/src/hooks/useOrg.ts`
- `client/src/hooks/useOrgs.ts`
- `client/src/utils/http.ts`
- `server/lahilo/group/org_service.py`
- `server/lahilo/auth/request_authorizer.py`
- `server/lahilo/aws/lambda_requests.py`

## Accounts and onboarding

[features/accounts-and-onboarding.md](features/accounts-and-onboarding.md)

- `client/src/layouts/SimpleLayout.tsx`
- `client/src/providers/AuthProvider.tsx`
- `client/src/components/Tutorial.tsx`
- `client/src/pages/tutorials/reader/ReaderTutorial.tsx`
- `client/src/pages/tutorials/installApp/InstallAppTutorial.tsx`
- `client/src/pages/account/privacy-policy/index.tsx`
- `client/src/pages/account/request-android-account-deletion/index.tsx`
- `client/src/index.tsx`
- `client/public/index.html`
- `client/public/resources/tutorials/`
- `infra/src/auth.py`
- `infra/lambdas/auth/pre_sign_up_trigger/app.py`

## Architecture

[architecture.md](architecture.md)

- `client/package.json`
- `client/capacitor.config.ts`
- `client/src/index.tsx`
- `client/src/utils/http.ts`
- `server/lahilo/app.py`
- `infra/app.py`
- `infra/src/api.py`
- `infra/src/web.py`
- `infra/src/db.py`
- `infra/src/auth.py`

## API

[platform/api.md](platform/api.md)

- `server/lahilo/app.py`
- `server/lahilo/documents/document_service.py`
- `server/lahilo/session/session_service.py`
- `server/lahilo/aws/athena_client.py`
- `server/lahilo/util/cache.py`
- `infra/src/api.py`
- `client/src/utils/http.ts`

## Data

[platform/data.md](platform/data.md)

- `server/lahilo/data/README.md`
- `server/lahilo/documents/document.py`
- `server/lahilo/documents/document_reader.py`
- `server/lahilo/documents/document_import_service.py`
- `server/lahilo/documents/partitioned_file.py`
- `server/lahilo/session/session.py`
- `server/lahilo/session/session_service.py`
- `server/lahilo/bulk.py`
- `server/lahilo/group/org_service.py`
- `infra/app.py`
- `infra/src/db.py`
- `infra/src/tables/documents_table.py`
- `infra/src/tables/sessions_table.py`

## Authentication

[platform/auth.md](platform/auth.md)

- `infra/src/auth.py`
- `infra/src/api.py`
- `infra/lambdas/auth/pre_sign_up_trigger/app.py`
- `client/src/providers/AuthProvider.tsx`
- `client/src/hooks/useAuth.tsx`
- `client/src/utils/http.ts`
- `server/lahilo/auth/current_user_service.py`
- `server/lahilo/auth/request_authorizer.py`
- `server/lahilo/aws/lambda_requests.py`
- `server/lahilo/group/org_service.py`

## Translation and dictionaries

[platform/translation.md](platform/translation.md)

- `server/lahilo/language/dictionary.py`
- `server/lahilo/language/definition.py`
- `server/lahilo/language/lemmatizer.py`
- `server/lahilo/language/glossary_comparator.py`
- `server/lahilo/language/similarity.py`
- `server/lahilo/util/string.py`
- `server/lahilo/documents/document.py`
- `server/lahilo/prepare.py`
- `server/lahilo/resources/`
- `server/lahilo/translation/`

## Content import

[platform/content-import.md](platform/content-import.md)

- `scraper/README.md`
- `scraper/Makefile`
- `scraper/src/main.py`
- `scraper/src/match.py`
- `scraper/src/combine.py`
- `scraper/src/review.py`
- `scraper/src/deduplicate.py`
- `scraper/src/scrapers/project_gutenberg_scraper.py`
- `scraper/src/scrapers/internet_archive_scraper.py`
- `scraper/src/scrapers/doc_index.py`
- `server/lahilo/import.py`
- `server/lahilo/documents/document.py`
- `server/lahilo/documents/document_import_reader.py`
- `server/lahilo/documents/document_import_service.py`
- `server/lahilo/data/scripts/sync-s3-documents.sh`
- `server/Makefile`
- `infra/Makefile`

## Deployment

[platform/deployment.md](platform/deployment.md)

- `infra/Makefile`
- `infra/app.py`
- `infra/core/constants.py`
- `infra/src/api.py`
- `infra/templates/`
- `server/Dockerfile`
- `server/Makefile`
- `client/package.json`
- `client/src/constants.ts`
- `.github/workflows/build-aab.yml`
- `.vscode/settings.json`
- `docker-compose.yml`
- `render.yaml`

## Document schema

[schema/document.schema.json](schema/document.schema.json)

- `server/lahilo/documents/document.py`
- `server/lahilo/documents/document_service.py`
- `server/lahilo/documents/document_import_service.py`

## Definition schema

[schema/definition.schema.json](schema/definition.schema.json)

- `server/lahilo/language/definition.py`

## Reading session schema

[schema/session.schema.json](schema/session.schema.json)

- `server/lahilo/session/session.py`
- `server/lahilo/language/vocab.py`
- `server/lahilo/app.py`

## Organization schema

[schema/organization.schema.json](schema/organization.schema.json)

- `server/lahilo/group/org_service.py`
- `client/src/components/OrgBanner.tsx`

## Reviews

[reviews.md](reviews.md)

- `server/lahilo/__test__/server/test__definition.py`
- `server/lahilo/__test__/server/test__dictionary.py`
- `server/lahilo/__test__/server/test__compare.py`
- `server/lahilo/__test__/server/test__similarity.py`

## Design

[design/design.md](../design/design.md)

- `client/src/index.css`
- `client/tailwind.config.js`
- `client/components.json`
- `client/cognito/style.css`
- `client/public/logo-6x.png`
- `client/src/components/Button.tsx`
- `client/src/components/Tag.tsx`
- `client/src/components/Token.tsx`
- `client/src/components/Controls.tsx`
- `client/src/components/Page.tsx`
- `client/src/components/Modal.tsx`
- `client/src/components/VocabTooltip.tsx`
- `client/src/components/VocabSheet.tsx`
- `client/src/components/Docs.tsx`
- `client/src/components/LanguageSelect.tsx`
- `client/src/components/LanguageSelectBar.tsx`
- `client/src/components/OrgBanner.tsx`
- `client/src/components/Tutorial.tsx`
- `client/src/components/Select.tsx`
- `client/src/components/ui/Tabs.tsx`
- `client/src/layouts/SimpleLayout.tsx`

## Screenshots

Captured from `client/` running locally, with text from `server/lahilo/data/documents/` and definitions from `server/lahilo/resources/es-en-enwiktionary.txt`.

- `spec/screenshots/`

## Demos

[demos.md](../demos.md)

- `client/src/hooks/useDoc.ts`
- `client/src/hooks/useVocab.ts`
- `client/src/pages/reader/ReaderPage.tsx`
- `client/src/pages/explore/ExplorePage.tsx`
- `client/src/components/Docs.tsx`
- `server/lahilo/app.py`
- `server/lahilo/documents/document_reader.py`
- `server/lahilo/language/dictionary.py`
- `server/lahilo/language/similarity.py`
- `server/lahilo/resources/es-en-enwiktionary.txt`
- `server/lahilo/data/documents/`

## Gaps

[gaps.md](gaps.md)

- `server/lahilo/app.py`
- `server/lahilo/auth/request_authorizer.py`
- `server/lahilo/data/README.md`
- `server/lahilo/documents/document.py`
- `server/lahilo/documents/document_reader.py`
- `server/lahilo/documents/document_import_service.py`
- `server/lahilo/import.py`
- `server/lahilo/session/session_service.py`
- `server/lahilo/__test__/server/`
- `server/Makefile`
- `server/README.md`
- `server/pyproject.toml`
- `server/postman/lahilo-web.json`
- `scraper/src/match.py`
- `scraper/src/language/utils.py`
- `scraper/src/scrapers/`
- `render.yaml`
- `docker-compose.yml`
- `client/config.yaml`
- `client/android/app/build.gradle`
- `client/public/manifest.json`
- `client/screenshots/`
- `client/src/index.tsx`
- `client/src/layouts/SimpleLayout.tsx`
- `client/src/models/language.ts`
- `client/src/hooks/useDoc.ts`
- `client/src/hooks/useSession.ts`
- `client/src/hooks/useAuth.tsx`
- `client/src/hooks/useMaximizeWindow.ts`
- `client/src/utils/http.ts`
- `client/src/pages/explore/ExplorePage.tsx`
- `client/src/pages/tutorials/`
