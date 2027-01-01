---
doc: 1
title: Deployment
summary: How to run, build, and host the rebuilt app.
tags: [lahilo]
id: "285428e241"
---

# Deployment

`https://lahilo.aprovan.com` is planned as a static site served from `dist/`, with AI off. Deploys are run outside this repository, which has no deployment workflow or cloud credentials. The build also supports running the optional server in a container.

## Local

```sh
pnpm install
pnpm dev                   # http://localhost:5173
LAHILO_AI=fake pnpm dev    # with the stand-in model
```

## Static hosting

```sh
pnpm install --frozen-lockfile
VITE_LAHILO_STATIC=1 LAHILO_COMMIT=<full sha> pnpm build
```

The build needs Node 24 and pnpm 9.15.9, and no environment variables or network access. It writes the site to `dist/`.

- Serve `dist/` from the root of a domain. Hash routing means no rewrite rules are needed, every request is same-origin, and hashed files live only under `assets/`.
- `VITE_LAHILO_STATIC=1` skips the `/api/ai/status` request and drops server-specific wording. Without it, a missing or non-JSON response also turns AI off.
- `dist/version.json` holds `{"commit": "<full sha>"}` from `LAHILO_COMMIT`, or from `git rev-parse HEAD` when that is unset. Outside a git checkout it says `unknown`.
- The host serves `privacy.html` at `/privacy`, and at the legacy app's `/account/privacy-policy` and `/account/request-android-account-deletion`.
- If a lazily loaded screen is missing because a new release replaced it, the app reloads once.

The site works under this Content Security Policy:

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'
```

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
| [Privacy policy](data.md#privacy-policy) | `/privacy`, from `public/privacy.html` |
| Deployed commit | `dist/version.json` |

Absolute URLs in these files use `https://lahilo.aprovan.com`, so link previews work only once the site is served there. `robots.txt` keeps crawlers out of `/api/`.

The legacy app-link files under `/.well-known/` were not carried over.

## Continuous integration

`.github/workflows/ci.yml` runs lint, unit tests, the build, and browser tests, and separately builds and starts the container. Changes only under `docs/` skip it. Among the browser tests, `e2e/static.spec.ts` serves `dist/` with no API and the policy above, opens a book, looks up a word, and checks that AI is off and that nothing is cross-origin or blocked.
