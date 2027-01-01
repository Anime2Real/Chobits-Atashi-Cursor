#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
identity=${CODESIGN_IDENTITY:--}
profile=${ATASHI_NOTARY_PROFILE:-}
if [[ "${REQUIRE_NOTARIZATION:-0}" == 1 && ( "$identity" == - || -z "$profile" ) ]]; then
  echo "Release requires Developer ID signing and a notary profile." >&2
  exit 1
fi
if [[ "$identity" == - && -n "$profile" ]]; then
  echo "An ad hoc build cannot be notarized." >&2
  exit 1
fi
mkdir -p dist
tmp=$(mktemp -d "$PWD/dist/build.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
app="$tmp/Atashi.app"
mkdir -p "$app/Contents/"{MacOS,Resources} "$tmp/Atashi.iconset"
node desktop/bundle.mjs "$app/Contents/Resources"
xcrun swift desktop/icon.swift "$tmp/Atashi.iconset"
iconutil -c icns "$tmp/Atashi.iconset" -o "$app/Contents/Resources/Atashi.icns"
cp desktop/Info.plist "$app/Contents/"
xcrun swiftc -O -target "$(uname -m)-apple-macosx14.0" desktop/main.swift desktop/Pointer.swift desktop/Companion.swift -o "$app/Contents/MacOS/Atashi"
if [[ "$identity" == - ]]; then
  codesign --force --sign - "$app"
else
  codesign --force --options runtime --timestamp --sign "$identity" "$app"
fi
codesign --verify --deep --strict "$app"
version=$(plutil -extract AtashiRelease raw desktop/Info.plist)
archive="Atashi-v${version}-macOS-$(uname -m).zip"
if [[ -n "$profile" ]]; then
  ditto -c -k --norsrc --noextattr --keepParent "$app" "$tmp/submit.zip"
  options=(--keychain-profile "$profile")
  if [[ -n "${ATASHI_NOTARY_KEYCHAIN:-}" ]]; then
    options+=(--keychain "$ATASHI_NOTARY_KEYCHAIN")
  fi
  xcrun notarytool submit "$tmp/submit.zip" "${options[@]}" --wait --output-format json > "$tmp/notary.json"
  if [[ $(plutil -extract status raw "$tmp/notary.json") != Accepted ]]; then
    cat "$tmp/notary.json" >&2
    exit 1
  fi
  xcrun stapler staple "$app"
  export REQUIRE_NOTARIZATION=1
fi
ditto -c -k --norsrc --noextattr --keepParent "$app" "$tmp/$archive"
(cd "$tmp" && shasum -a 256 "$archive" > "$archive.sha256")
if [[ ${REQUIRE_NOTARIZATION:-0} == 1 ]]; then
  bash desktop/verify.sh "$tmp"
fi
if [[ -e dist/Atashi.app ]]; then mv dist/Atashi.app "$tmp/previous.app"; fi
mv "$app" dist/
mv "$tmp/$archive" "$tmp/$archive.sha256" dist/
