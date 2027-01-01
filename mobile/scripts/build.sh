#!/usr/bin/env bash
# Usage: scripts/build.sh <web|sync|ios-sim|ios-archive|ios-upload|android-debug|android-release>
# Env: LAHILO_VERSION, LAHILO_BUILD override version.json.
#      LAHILO_KEYSTORE, LAHILO_KEYSTORE_PASSWORD, LAHILO_KEY_ALIAS, LAHILO_KEY_PASSWORD sign Android releases.
set -euo pipefail

if [ -n "${LAHILO_KEYSTORE:-}" ]; then
  LAHILO_KEYSTORE=$(cd "$(dirname "$LAHILO_KEYSTORE")" && pwd)/$(basename "$LAHILO_KEYSTORE")
  export LAHILO_KEYSTORE
fi
cd "$(dirname "$0")/.."
MOBILE=$PWD
ROOT=$(dirname "$MOBILE")
OUT=$MOBILE/out
BUILD=$MOBILE/build
TEAM=${LAHILO_TEAM:-L372MAKSL2}
VERSION=${LAHILO_VERSION:-$(node -p "require('./version.json').version")}
NUMBER=${LAHILO_BUILD:-$(node -p "require('./version.json').build")}
export LAHILO_VERSION=$VERSION LAHILO_BUILD=$NUMBER
mkdir -p "$OUT" "$BUILD"

web() {
  (cd "$ROOT" && node scripts/build-content.mjs && pnpm exec tsc -p mobile && pnpm exec vite build -c mobile/vite.config.mjs --logLevel warn)
}

sync() {
  web
  pnpm exec cap sync "$@"
}

gradle() {
  (cd android && ./gradlew --no-daemon -q "$@")
}

archive() {
  local name="Lahilo-$VERSION-$NUMBER.xcarchive"
  rm -rf "${OUT:?}/$name"
  xcodebuild archive -quiet \
    -project ios/App/App.xcodeproj -scheme App -configuration Release \
    -destination 'generic/platform=iOS' -archivePath "$OUT/$name" \
    -derivedDataPath "$BUILD/ios" \
    MARKETING_VERSION="$VERSION" CURRENT_PROJECT_VERSION="$NUMBER" DEVELOPMENT_TEAM="$TEAM" \
    "$@"
}

case "${1:-}" in
  web) web ;;
  sync) sync ;;
  ios-sim)
    sync ios
    xcodebuild build -quiet \
      -project ios/App/App.xcodeproj -scheme App -configuration Debug \
      -destination 'generic/platform=iOS Simulator' -derivedDataPath "$BUILD/ios" \
      ONLY_ACTIVE_ARCH=NO ARCHS="$(uname -m)" CODE_SIGNING_ALLOWED=NO \
      MARKETING_VERSION="$VERSION" CURRENT_PROJECT_VERSION="$NUMBER"
    echo "Built $BUILD/ios/Build/Products/Debug-iphonesimulator/App.app"
    ;;
  ios-archive)
    # Unsigned archive, for CI checks.
    sync ios
    archive CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO
    ;;
  ios-upload)
    # Signs with the Apple account in Xcode and uploads for internal TestFlight testing only.
    sync ios
    archive -allowProvisioningUpdates
    cat >"$BUILD/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>$TEAM</string>
  <key>testFlightInternalTestingOnly</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>uploadSymbols</key><true/>
</dict></plist>
PLIST
    xcodebuild -exportArchive -archivePath "$OUT/Lahilo-$VERSION-$NUMBER.xcarchive" \
      -exportOptionsPlist "$BUILD/export.plist" -exportPath "$BUILD/export" -allowProvisioningUpdates
    ;;
  android-debug)
    sync android
    gradle assembleDebug
    cp android/app/build/outputs/apk/debug/app-debug.apk "$OUT/lahilo-$VERSION-$NUMBER-debug.apk"
    echo "Built $OUT/lahilo-$VERSION-$NUMBER-debug.apk"
    ;;
  android-release)
    if [ -n "${LAHILO_KEYSTORE:-}" ]; then
      suffix=""
    else
      echo "LAHILO_KEYSTORE is not set; building an unsigned bundle." >&2
      suffix="-unsigned"
    fi
    sync android
    gradle bundleRelease
    cp android/app/build/outputs/bundle/release/app-release.aab "$OUT/lahilo-$VERSION-$NUMBER$suffix.aab"
    echo "Built $OUT/lahilo-$VERSION-$NUMBER$suffix.aab"
    ;;
  *)
    sed -n '2,4p' scripts/build.sh >&2
    exit 2
    ;;
esac
