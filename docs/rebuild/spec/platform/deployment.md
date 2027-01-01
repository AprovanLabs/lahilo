---
doc: 1
title: Deployment
summary: How to run, build, and host the rebuilt app.
tags: [lahilo]
id: "285428e241"
---

# Deployment

Hosting for the rebuild has not been chosen. The build supports both a static host and a container. The repository has no deployment workflow.

## Local

```sh
pnpm install
pnpm dev                   # http://localhost:5173
LAHILO_AI=fake pnpm dev    # with the stand-in model
```

## Static hosting

`pnpm build` writes the site to `dist/`. Serve it from the root of a domain. Hash routing means no rewrite rules are needed. When `/api/ai/status` is missing, the app treats AI as off.

## Server or container

`pnpm start` runs `dist-server/index.js`, a single file that serves `dist/` with gzip and caching and exposes the AI endpoints. `PORT` defaults to 5173.

```sh
docker build -t lahilo .
docker run -p 8080:8080 -v lahilo-data:/data lahilo
```

The image runs as an unprivileged user on port 8080 and checks `/api/health`. Keep `/data` on a persistent volume in live mode, because the spend ledger lives there. Set `LAHILO_TRUST_PROXY=1` only behind a reverse proxy. All settings are in `.env.example`. Before enabling AI for imported text in live mode, complete the [prerequisites](ai.md#before-enabling-it-live).

## Continuous integration

`.github/workflows/ci.yml` runs lint, unit tests, the build, and browser tests, and separately builds and starts the container. Changes only under `docs/` skip it.
