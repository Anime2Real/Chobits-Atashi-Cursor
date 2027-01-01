#!/bin/bash
# Verify the shipped ZIP, not the app left in the build directory.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(plutil -extract AtashiRelease raw desktop/Info.plist)
arch=$(uname -m)
zip="Atashi-v${version}-macOS-${arch}.zip"
(cd dist && shasum -a 256 -c "$zip.sha256")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
ditto -x -k "dist/$zip" "$tmp"
app="$tmp/Atashi.app"
codesign --verify --strict "$app"
cmp desktop/Info.plist "$app/Contents/Info.plist"
lipo -verify_arch "$arch" "$app/Contents/MacOS/Atashi"
for file in pet.html pet.js Three-LICENSE.txt Atashi.icns; do
    test -s "$app/Contents/Resources/$file"
done
"$app/Contents/MacOS/Atashi" --check
echo "Verified $zip"
