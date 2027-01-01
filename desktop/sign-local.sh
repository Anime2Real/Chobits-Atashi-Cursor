#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${CODESIGN_IDENTITY:-}" ]]; then
  identity=$(security find-identity -v -p codesigning | awk '/Developer ID Application:/ {print $2}')
  [[ "$identity" =~ ^[0-9A-Fa-f]{40}$ ]] || { echo 'Set CODESIGN_IDENTITY to one Developer ID Application identity.' >&2; exit 1; }
  export CODESIGN_IDENTITY="$identity"
fi
export ATASHI_NOTARY_PROFILE=${ATASHI_NOTARY_PROFILE:-atashi-notary}
export REQUIRE_NOTARIZATION=1
npm test
bash desktop/build.sh
