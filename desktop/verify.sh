#!/bin/bash
# Verify the shipped ZIP, not the app left in the build directory.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(plutil -extract AtashiRelease raw desktop/Info.plist)
arch=$(uname -m)
zip="Atashi-v${version}-macOS-${arch}.zip"
dir=${1:-dist}
(cd "$dir" && shasum -a 256 -c "$zip.sha256")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
ditto -x -k "$dir/$zip" "$tmp"
app="$tmp/Atashi.app"
codesign --verify --deep --strict "$app"
if [[ ${REQUIRE_NOTARIZATION:-0} == 1 ]]; then
  codesign -dv --verbose=4 "$app" 2>"$tmp/signature"
  grep -q '^Authority=Developer ID Application:' "$tmp/signature"
  grep -q '^Timestamp=' "$tmp/signature"
  grep -q '(runtime)' "$tmp/signature"
  if [[ -n "${APPLE_TEAM_ID:-}" ]]; then
    grep -Fxq "TeamIdentifier=$APPLE_TEAM_ID" "$tmp/signature"
  fi
  xcrun stapler validate "$app"
  spctl --assess --type execute --verbose=2 "$app"
fi
cmp desktop/Info.plist "$app/Contents/Info.plist"
lipo "$app/Contents/MacOS/Atashi" -verify_arch "$arch"
for file in pet.html pet.js Three-LICENSE.txt Atashi.icns; do
    test -s "$app/Contents/Resources/$file"
done
"$app/Contents/MacOS/Atashi" --check
echo "Verified $zip"
