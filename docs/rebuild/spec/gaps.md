---
doc: 1
title: Gaps and deferred work
summary: Known limitations and the earlier requests left for later.
tags: [lahilo]
id: bebb3c0218
---

# Gaps and deferred work

## Known limitations

- Data lives in one browser. Clearing site data loses it unless a backup exists, and browser storage holds only a few megabytes of imports.
- The live AI path has been tested only with stubs.
- AI for imported text is off unless the operator enables it, covers only audits and lesson drafts, and reads at most the first 8,000 characters per language.
- On-device translation needs a browser with the Translator API. Voice quality varies by device.
- Most Spanish–French dictionary entries are derived through English.
- Level estimates and placement are rough heuristics calibrated on a small library.
- The library has 15 short texts. No classic is below B1, and none pairs Spanish with French.
- The interface, book descriptions, and locally drafted notes are in English.
- The app has no offline cache, so it needs a connection to open.

## Deferred requests

## Deferred requests

| Request | Why it waits |
| --- | --- |
| Accounts and sync | Needs identity and a hosted database. The storage interface and backups leave room for it. |
| Organizations, class sets, and admin views ([#12](https://github.com/AprovanLabs/lahilo/issues/12), [#14](https://github.com/AprovanLabs/lahilo/issues/14), [#16](https://github.com/AprovanLabs/lahilo/issues/16), [#22](https://github.com/AprovanLabs/lahilo/issues/22)) | Depend on accounts. Reading packs cover sharing and assigning for now. |
| Reporting assignment results to a teacher ([#15](https://github.com/AprovanLabs/lahilo/issues/15)) | Same dependency. |
| Definitions in the language being learned ([#3](https://github.com/AprovanLabs/lahilo/issues/3), [#39](https://github.com/AprovanLabs/lahilo/issues/39)) | Needs a suitable monolingual dictionary for each language. |
| Usage analytics ([#20](https://github.com/AprovanLabs/lahilo/issues/20)) | Conflicts with keeping reading data on the device by default. |
| Direct Quizlet export ([#5](https://github.com/AprovanLabs/lahilo/issues/5)) | CSV export covers the common case. |
| Feedback form ([#6](https://github.com/AprovanLabs/lahilo/issues/6)) | Needs somewhere to send feedback. |

Native mobile apps ([#31](https://github.com/AprovanLabs/lahilo/issues/31)) were deferred at first and are now proposed. See [Mobile apps](platform/mobile.md).

## Other deferred work

Speech recognition and pronunciation grading, recorded or cloud narration, EPUB and PDF import, migrating the rest of the legacy catalog, full-length books, a translated interface, and more languages.
