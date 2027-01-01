#!/bin/bash
# Import the one distribution identity only on an ephemeral macOS runner.
set -euo pipefail
umask 077
for name in MAC_CERTS_BASE64 MAC_CERTS_PASSWORD APPLE_ID APPLE_APP_SPECIFIC_PASSWORD APPLE_TEAM_ID; do
  if [[ -z "${!name:-}" ]]; then
    echo "::error::Missing Actions secret $name" >&2
    exit 1
  fi
done
[[ ${GITHUB_REF:-} == refs/heads/main && ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted && ${RUNNER_OS:-} == macOS ]] || exit 1
dir=$(mktemp -d "$RUNNER_TEMP/atashi.XXXXXXXX")
keychain="$dir/build.keychain-db"
cleanup(){
  security delete-keychain "$keychain" >/dev/null 2>&1 || true
  rm -rf "$dir"
}
trap cleanup EXIT
password=$(openssl rand -hex 24)
security create-keychain -p "$password" "$keychain"
security set-keychain-settings -lut 3600 "$keychain"
security unlock-keychain -p "$password" "$keychain"
printf '%s' "$MAC_CERTS_BASE64" | base64 -D > "$dir/signing.p12"
security import "$dir/signing.p12" -P "$MAC_CERTS_PASSWORD" -k "$keychain" -T /usr/bin/codesign
rm "$dir/signing.p12"
security set-key-partition-list -S apple-tool:,apple: -s -k "$password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" "$HOME/Library/Keychains/login.keychain-db"
identity=$(security find-identity -v -p codesigning "$keychain" | awk -v team="($APPLE_TEAM_ID)" '/Developer ID Application:/ && index($0,team) {print $2}')
[[ "$identity" =~ ^[0-9A-Fa-f]{40}$ ]] || { echo 'Expected one valid Developer ID Application identity for this team.' >&2; exit 1; }
export ATASHI_NOTARY_PROFILE="atashi-$GITHUB_RUN_ID"
export ATASHI_NOTARY_KEYCHAIN="$keychain"
xcrun notarytool store-credentials "$ATASHI_NOTARY_PROFILE" --keychain "$keychain" --apple-id "$APPLE_ID" --team-id "$APPLE_TEAM_ID" --password "$APPLE_APP_SPECIFIC_PASSWORD"
unset APPLE_ID APPLE_APP_SPECIFIC_PASSWORD MAC_CERTS_BASE64 MAC_CERTS_PASSWORD
CODESIGN_IDENTITY="$identity" REQUIRE_NOTARIZATION=1 bash desktop/build.sh
