# Lahilo for iOS and Android

Capacitor shells around the web app. Books, dictionaries, and fonts ship inside the app, so it works offline and makes no requests to the website. AI assistance is off.

| Platform | Identifier           | Minimum     |
| -------- | -------------------- | ----------- |
| iOS      | `app.aprovan.lahilo` | iOS 16      |
| Android  | `com.aprovan.lahilo` | Android 8.0 |

## Build

Requires Node 24, pnpm 9, Xcode 26 for iOS, and JDK 21 with the Android SDK for Android. Install dependencies at the repository root and here.

```sh
pnpm install
pnpm ios            # debug build for the simulator
pnpm ios:archive    # unsigned release archive
pnpm android        # debug APK
pnpm android:release
pnpm test
```

Output goes to `out/`. `version.json` sets the version and build number; `LAHILO_VERSION` and `LAHILO_BUILD` override it. If you change `version.json`, update the matching values in the Xcode project too.

## Release

**iOS.** On a Mac signed in to the Apple developer team in Xcode, run `LAHILO_BUILD=101 pnpm ios:upload`. Xcode signs the build and uploads it to TestFlight for internal testing only.

**Android.** The upload key lives only in GitHub Actions secrets. Run `pnpm android:signed 101` to have the `Mobile release (Android)` workflow sign a bundle and return it encrypted for a one-time key. The same workflow can upload straight to Play internal testing when a `PLAY_SERVICE_ACCOUNT` secret exists. To sign locally, set the `LAHILO_KEYSTORE*` variables listed in `scripts/build.sh`.

Keep keys, passwords, and signed builds out of the repository.

## Test on a device

`pnpm tour <ios|android> <device id> [test|capture|demo]` reinstalls the debug build on a booted simulator or emulator, which erases its Lahilo data.

- `test` checks startup, onboarding, safe areas, lookup, speech, back navigation, persistence, and file import and export.
- `capture` saves screens with sample progress. Capture an iPhone to `out/ios`, an iPad to `out/ipad`, and an Android phone to `out/android`, then run `pnpm artwork` to compose store screenshots.
- `demo` records a short walkthrough.

## How it fits together

- `vite.config.mjs` builds the shared app into `www/`, starts it from `src/main.ts`, and swaps `src/app/device.ts` for `src/device.ts`.
- `src/main.ts` mirrors saved data to app storage, handles back navigation, and syncs the theme with the system bars. `src/mobile.css` handles safe areas.
- `LahiloPlugin` in `ios/App/App/CapacitorView.swift` and `android/app/src/main/java/com/aprovan/lahilo/` provides speech, file export, and storage.
- `store/` holds listing copy, icons, and the Play feature graphic. `pnpm icons` regenerates icons from `brand/mark.svg`.
