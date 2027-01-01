#!/usr/bin/env bash
set -euo pipefail
: "${GH_TOKEN:?}" "${GITHUB_REPOSITORY:?}" "${GITHUB_SHA:?}" "${TAG:?}"
[[ "$GITHUB_REF" == refs/heads/main ]]
repo="repos/$GITHUB_REPOSITORY"
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' fetch origin "refs/tags/$TAG:refs/tags/$TAG"
test "$(git rev-parse "refs/tags/$TAG^{commit}")" = "$GITHUB_SHA"
test "$(git rev-parse HEAD)" = "$GITHUB_SHA"
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
# Preserve the monotonic bundle build number without touching stable download links.
git add desktop/Info.plist
if [[ $TAG != *-* ]]; then
  git add desktop/downloads.json docs/index.html docs/v1/index.html README.md README.ja.md README.en.md desktop/README.md desktop/portable/README.md
fi
git commit -m "Update desktop downloads for $TAG"
files=("Atashi-$TAG-macOS-arm64.zip" "Atashi-$TAG-Windows-x64.zip" "Atashi-$TAG-Ubuntu-amd64.deb" SHA256SUMS release.json "Atashi-$TAG-macOS-arm64.zip.sha256")
check_refs(){
  test "$(gh api "$repo/commits/main" --jq .sha)" = "$GITHUB_SHA"
  test "$(gh api "$repo/commits/refs/tags/$TAG" --jq .sha)" = "$GITHUB_SHA"
}
check_refs
prerelease=false
if [[ $TAG == *-* ]]; then prerelease=true; fi
(
  cd dist/release
  sha256sum -c SHA256SUMS
  gh release create "$TAG" --verify-tag --draft --prerelease="$prerelease" --title "Atashi $TAG · macOS / Windows / Ubuntu" --notes-file ../notes.md "${files[@]}"
  gh release view "$TAG" --json assets,isDraft --jq 'select(.isDraft) | .assets[] | select(.state=="uploaded") | [.digest,.name] | @tsv' | sort > ../remote
  for file in "${files[@]}"; do
    printf 'sha256:%s\t%s\n' "$(sha256sum "$file" | cut -d' ' -f1)" "$file"
  done | sort > ../local
  diff -u ../local ../remote
)
check_refs
if [[ $TAG == *-* ]]; then
  gh release edit "$TAG" --draft=false --prerelease
else
  gh release edit "$TAG" --draft=false --latest
fi
test "$(gh release view "$TAG" --json isDraft --jq .isDraft)" = false
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin HEAD:main
if [[ $TAG == *-* ]]; then exit 0; fi
# A bot push does not itself trigger the branch-based Pages build.
gh api -X POST "$repo/pages/builds" --silent
for attempt in {1..36}; do
  if curl -fsSL --max-time 15 "https://anime2real.github.io/Chobits-Atashi-Cursor/?release=$TAG&check=$attempt" -o dist/live.html &&
     grep -Fq "/download/$TAG/Atashi-$TAG-macOS-arm64.zip" dist/live.html &&
     grep -Fq "/download/$TAG/Atashi-$TAG-Windows-x64.zip" dist/live.html &&
     grep -Fq "/download/$TAG/Atashi-$TAG-Ubuntu-amd64.deb" dist/live.html; then
    exit 0
  fi
  sleep 10
done
echo 'Release published, Pages verification timed out' >&2
exit 1
