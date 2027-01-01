#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="$PWD/dist/Atashi.app"
mkdir -p "$app/Contents/"{MacOS,Resources}
node desktop/bundle.mjs
mkdir -p dist/Atashi.iconset
xcrun swift desktop/icon.swift dist/Atashi.iconset
iconutil -c icns dist/Atashi.iconset -o "$app/Contents/Resources/Atashi.icns"
cp desktop/Info.plist "$app/Contents/"
xcrun swiftc -O -target "$(uname -m)-apple-macosx14.0" desktop/main.swift desktop/Pointer.swift desktop/Companion.swift -o "$app/Contents/MacOS/Atashi"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
version=$(plutil -extract AtashiRelease raw desktop/Info.plist)
archive="Atashi-v${version}-macOS-$(uname -m).zip"
ditto -c -k --norsrc --noextattr --keepParent "$app" "dist/$archive"
(cd dist && shasum -a 256 "$archive" > "$archive.sha256")
