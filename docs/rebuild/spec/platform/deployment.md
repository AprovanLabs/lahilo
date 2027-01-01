---
doc: 1
title: Deployment
summary: How to run, build, and host the rebuilt app.
tags: [lahilo]
id: "285428e241"
---

# Deployment

The public address is `https://lahilo.aprovan.com`. Hosting for the rebuild has not been chosen. The build supports both a static host and a container. The repository has no deployment workflow.

## Local

```sh
pnpm install
pnpm dev                   # http://localhost:5173
LAHILO_AI=fake pnpm dev    # with the stand-in model
```

## Static hosting

`pnpm build` writes the site to `dist/`. Serve it from the root of a domain. Hash routing means no rewrite rules are needed. The host should serve `index.html` for directory paths such as `/privacy/`, which most static hosts do by default. When `/api/ai/status` is missing, the app treats AI as off.

## Server or container

`pnpm start` runs `dist-server/index.js`, a single file that serves `dist/` with gzip and caching and exposes the AI endpoints. `PORT` defaults to 5173, and `LAHILO_STATIC` can point at a different build directory.

```sh
docker build -t lahilo .
docker run -p 8080:8080 -v lahilo-data:/data lahilo
```

The image runs as an unprivileged user on port 8080 and checks `/api/health`. The server shuts down promptly on `SIGTERM`. Keep `/data` on a persistent volume in live mode, because the spend ledger lives there. Set `LAHILO_TRUST_PROXY=1` only behind a reverse proxy. All settings are in `.env.example`. Before enabling AI for imported text in live mode, complete the [prerequisites](ai.md#before-enabling-it-live).

## Public site

| Item | Where |
| --- | --- |
| Title, description, canonical URL, Open Graph and Twitter tags | `index.html` |
| Link preview image, 1200×630 | `public/brand/og-image.jpg` |
| Favicon | `public/favicon.ico` |
| Apple touch icon and manifest icons (192, 512, maskable 512) | `public/brand/` |
| Web app manifest | `public/manifest.webmanifest` |
| Crawler rules and sitemap | `public/robots.txt`, `public/sitemap.xml` |
| [Privacy policy](data.md#privacy-policy) | `/privacy/`, from `public/privacy/index.html` |

Absolute URLs in these files use `https://lahilo.aprovan.com`, so link previews work only once the site is served there. `robots.txt` keeps crawlers out of `/api/`.

Two addresses from the legacy app still work, in case app store listings point at them. The build copies the privacy policy to `/account/privacy-policy`, and `/account/request-android-account-deletion` explains how to delete data. The legacy app-link files under `/.well-known/` were not carried over.

## Continuous integration

`.github/workflows/ci.yml` runs lint, unit tests, the build, and browser tests, and separately builds and starts the container. Changes only under `docs/` skip it.
