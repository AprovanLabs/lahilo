---
doc: 1
title: Mobile apps
summary: How the iOS and Android apps are built, tested, and released.
tags: [lahilo]
id: d1e5cc1feb
---

# Mobile apps

The iOS and Android apps wrap the web app in Capacitor 9. Everything they need ships inside the app, so they work offline and make no requests to the website. They are proposed in [pull request #44](https://github.com/AprovanLabs/lahilo/pull/44), and the code lives in `mobile/`.

![The library, a word lookup, a quick check, and dark mode on iPhone and Android](../screenshots/mobile.png)

| | iOS | Android |
| --- | --- | --- |
| Identifier | `app.aprovan.lahilo` | `com.aprovan.lahilo` |
| Minimum system | iOS 16 | Android 8.0 (API 26) |
| Devices | iPhone and iPad | Phones and tablets |
| First rebuild release | 2.0.0 (100) | 2.0.0 (100) |

Both keep the identifiers and store records of the legacy apps. Build numbers start at 100 to stay clear of earlier uploads.

## How the apps differ from the web

The shared web code is unchanged. `mobile/vite.config.mjs` builds it into `mobile/www/`, starts it from `mobile/src/main.ts`, replaces `src/app/device.ts` with a native version, and rewords a few phrases that mention the browser. A small native plugin, `LahiloPlugin`, does the platform work.

| Area | Behavior in the apps |
| --- | --- |
| Content | All books, dictionaries, and fonts are bundled. New books arrive with an app update. |
| Read-aloud | Uses the system speech engine. Android prefers installed voices that work offline. |
| Export | iOS opens the share sheet. Android saves backups and CSV files where the reader chooses and opens the share sheet for reading packs. |
| Import | Uses the system file picker. |
| Storage | Each save is also written to a file in app storage, which survives cleared web storage and holds more. |
| Back | Android back closes the open dialog or panel, then returns to the previous screen. Top-level tabs return to the library. iOS maps a swipe from the left edge to the same action. |
| Layout | Content stays clear of notches and system bars, and the status bar follows the app theme. |
| AI and automatic translation | Off. Readers can still paste their own translation in Studio. |
| Privacy | Shows the bundled copy of the [privacy policy](data.md#privacy-policy). The apps collect no data, and the Android app has no internet permission. |

The apps need no `/.well-known/` files and no cross-origin access on the host. Links to other sites open in the system browser.

## Build and test

Install dependencies at the repository root and in `mobile/`, then run these from `mobile/`. iOS needs Xcode 26 and Android needs JDK 21 and the Android SDK.

```sh
pnpm ios              # debug build for the simulator
pnpm android          # debug APK
pnpm test             # unit tests
pnpm tour ios <id>    # on-device checks
```

`scripts/tour.mjs` reinstalls the debug build on a booted simulator or emulator and checks startup without outside requests, onboarding, safe areas, lookup, speech, back navigation on Android, persistence, export, and import. The iOS simulator build includes a test hook for this, which release builds leave out.

`.github/workflows/mobile.yml` runs the unit tests and builds both platforms without signing. Changes only under `docs/` skip it.

## Release

`mobile/version.json` sets the version and build number. Raise the build number for every upload, or pass `LAHILO_BUILD`.

- **iOS.** `pnpm ios:upload` on a Mac signed in to the developer team in Xcode signs the app and uploads it to TestFlight for internal testing only. A public release needs a separate upload without that restriction.
- **Android.** The upload key is held only in GitHub Actions secrets. The manual workflow `.github/workflows/mobile-release.yml` builds the bundle and signs it in a separate job. `pnpm android:signed <build>` starts that workflow and downloads the bundle encrypted for a one-time key. With a Play service account configured, the workflow can upload straight to internal testing.

Signed builds are never published as plain artifacts, because the repository is public.

## Store material

`mobile/store/` holds the listing copy for both stores, the 1024 and 512 pixel icons, and the 1024×500 Play feature graphic. Icons come from the vector mark in `mobile/brand/`. To regenerate screenshots, run `pnpm tour <platform> <id> capture` on an iPhone, an iPad, and an Android phone, then `pnpm artwork`. It produces seven screenshots each at 1320×2868, 2064×2752, and 1080×1920.

## Limits

- The apps have been tested on simulators and emulators only.
- The iOS edge swipe has no automated test.
- Content updates require a store release.
- There are no reminders, widgets, or links that open the app.
