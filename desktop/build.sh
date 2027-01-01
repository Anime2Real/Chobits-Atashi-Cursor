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
ditto -c -k --keepParent "$app" "dist/Atashi-v3.0.0-preview-$(uname -m).zip"
