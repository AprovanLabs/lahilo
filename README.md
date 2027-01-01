# lahilo

Learn Spanish, French, or English by reading. Tap any word for its meaning, keep the translation one tap away, and remember new words in the sentences where you met them.

[lahilo.aprovan.com](https://lahilo.aprovan.com/) · [Privacy policy](https://lahilo.aprovan.com/privacy)

- **Reader** with instant word lookup, side-by-side or line-by-line translation, pages that fit the screen, and read-aloud.
- **Recall while you read.** Quick checks on page turns, a recall prompt before revealing saved words, and a short quiz after each chapter.
- **Spaced review** that moves from recognizing a word to filling a gap to typing it.
- **Library** of six graded stories (A1 to B2) and nine realigned public-domain excerpts, each with a lesson.
- **Studio** for importing your own text, aligning a translation, auditing quality, drafting lessons, and sharing reading assignments as files.
- **Private by default.** No account. Reading data stays in the browser and can be exported.

## Run it

Requires Node 24 and pnpm 9.

```sh
pnpm install
pnpm dev                      # http://localhost:5173
LAHILO_AI=fake pnpm dev       # with the local stand-in model
LAHILO_AI=fake LAHILO_AI_IMPORTS=on pnpm dev   # also for imported text
```

## Check it

```sh
pnpm lint
pnpm test                     # unit tests, including an audit of every book
pnpm build
pnpm exec playwright install chromium
pnpm e2e                      # desktop and mobile browser tests against the build
```

Set `PW_CHANNEL=chrome` to run browser tests with an installed Chrome.

## Host it

`pnpm build` writes a static site to `dist/` and a single-file server to `dist-server/`.

- **Static:** serve `dist/` from the root of any static host. Everything except optional AI assistance works.
- **Server:** run `pnpm start`, or build the container:

```sh
docker build -t lahilo .
docker run -p 8080:8080 -v lahilo-data:/data lahilo
```

Link previews and the canonical URL in `index.html`, `public/robots.txt`, and `public/sitemap.xml` point at `https://lahilo.aprovan.com`. For a static deployment:

- Build with `VITE_LAHILO_STATIC=1` to skip the AI status request.
- `dist/version.json` records the commit from `LAHILO_COMMIT`, or from `git rev-parse HEAD` when that is unset.
- The privacy policy is `public/privacy.html`, shown inside the app too. The contact address appears once, in its Contact section. Have the host serve it at `/privacy`, and at the earlier app's `/account/privacy-policy` and `/account/request-android-account-deletion`.
- `e2e/static.spec.ts` checks the build on a host with no API and the expected Content Security Policy.

## AI assistance

Every feature has a fast path that runs on the device. AI is an optional second step that the reader asks for, and it is off by default.

`LAHILO_AI=fake` answers with a deterministic local model. `LAHILO_AI=live` calls OpenRouter only when an API key, an access code, a daily call limit, and a total budget are all set. By default, requests are rebuilt from built-in library text, so nothing a reader types or imports reaches the provider.

`LAHILO_AI_IMPORTS=on` adds one opt-in exception: Studio can send imported text for an AI review or lesson draft. It uses the same access code and limits, caps each request at 8,000 characters per language, and asks the author to confirm every time, including that they have the right to send the text. Before enabling it in live mode, get the owner's approval, use a dedicated capped key with credit, and check that key's prompt logging. See `.env.example`.

## Layout

| Path                     | Contents                                                               |
| ------------------------ | ---------------------------------------------------------------------- |
| `src/core`               | Lookup, alignment, analysis, scheduling, quizzes, and planning. No UI. |
| `src/app`, `src/screens` | React app                                                              |
| `server`                 | Static hosting and the AI gate                                         |
| `content`                | Books, lessons, and curated glossary                                   |
| `data/lexicon`           | Compiled dictionaries                                                  |
| `public`                 | Images, icons, and the privacy policy                                  |
| `scripts`                | Content and dictionary builders                                        |
| `tests`, `e2e`           | Unit and browser tests                                                 |
| `docs`                   | Product documentation; see `docs/rebuild` for this version             |

To add a book, drop a text file in `content/stories` or `content/classics` using the format described in `scripts/build-content.mjs`, add its lesson to `content/lessons.json`, and run `pnpm test`.

## Credits

Dictionary data is derived from Wiktionary and other open datasets. Sources and licenses are in [`data/lexicon/ATTRIBUTION.md`](data/lexicon/ATTRIBUTION.md). Classic texts are in the public domain; each file names its source.
