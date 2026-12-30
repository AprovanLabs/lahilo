---
title: Deployment
summary: How Lahilo is built, deployed to AWS, packaged for mobile, and run locally.
tags: [lahilo]
---

# Deployment

## AWS

Production is one CDK stack, `Lahilo-<Environment>`, defined in `infra/app.py`. The environment defaults to `production`. Deploys are run by hand from `infra/`, which reads its settings from `infra/.env`.

| Command | What it does |
| --- | --- |
| `make install` | Installs CDK and its Python libraries |
| `make image` | Creates the ECR repository if needed, builds `server/Dockerfile`, and pushes the image |
| `make server` | Bootstraps and deploys the stack, then applies the sign-in page styling |
| `make client` | Builds the client with the stack outputs, syncs it to S3, and invalidates `index.html` in CloudFront |
| `make sync` | Uploads new book files and refreshes the catalog |

Deploy settings include `ENVIRONMENT`, `ORG_ID`, `AWS_ACCOUNT_ID`, `AWS_DEFAULT_REGION`, `DOMAIN_NAME`, `CERTIFICATE_ARN`, `CLOUDFRONT_ID`, and optional Google sign-in credentials.

The server image is based on the Lambda Python 3.10 image and includes the spaCy models and dictionaries.

All three functions have a 60 second timeout. The docs and definition functions get 2048 MB, and the definition function is limited to one concurrent run.

The table, both buckets, and the user pool are set to be destroyed when the stack is removed.

`infra/templates/` has separate CloudFormation templates for a certificate, DNS records, and billing alarms.

## Client configuration

The client reads `REACT_APP_API_URL`, `REACT_APP_PUBLIC_API_URL`, `REACT_APP_UI_URL`, `REACT_APP_AWS_REGION`, `REACT_APP_USER_POOL_ID`, `REACT_APP_COGNITO_CLIENT_ID`, `REACT_APP_COGNITO_DOMAIN_NAME`, `REACT_APP_FEEDBACK_FORM_URL`, and `REACT_APP_MODE` at build time.

## Mobile

`npm run build:android` and `npm run build:ios` in `client/` build the web app and copy it into the native projects. `client/public/.well-known/` holds the association files for app links.

The GitHub Actions workflow named Deploy, in `.github/workflows/build-aab.yml`, runs on pushes to `main` and on pull requests. It builds a signed Android bundle and keeps it as a build artifact. It publishes nothing.

## Local development

In `server/`, `make install` installs dependencies and prepares dictionaries, and `make start-local` serves the API on port 10000. The Makefile expects a `.env` file, and the API needs AWS credentials and the variables listed in [API](api.md).

In `client/`, `npm start` serves on port 4300 using `.env.local`.

`docker-compose.yml` runs the Lambda image locally.

## Tests

Server tests are in `server/lahilo/__test__/server/` and cover dictionaries and chapter comparison. They are meant for pytest, which is configured only in the editor settings and is not a declared dependency. No workflow runs them, and the client has no tests.

## Older hosting

`render.yaml` describes an API and a static site on Render. Its paths predate the current layout.
