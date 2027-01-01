#!/usr/bin/env bash
# Exercise publication against local bare repositories. No credentials or network.
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/bin"
cat > "$work/bin/gh" <<'EOF'
#!/bin/bash
set -eu
echo "$*" >> "$MOCK/calls"
case "$1 $2" in
"api -X") exit 0;;
"api "*) echo "$GITHUB_SHA";;
"release create") test "$3" = "$TAG"; test -f ../notes.md; touch "$MOCK/draft";;
"release view")
 if test -f "$MOCK/public"; then echo false; else
   test -f "$MOCK/draft"
   for f in *; do printf 'sha256:%s\t%s\n' "$(sha256sum "$f" |cut -d' ' -f1)" "$f"; done
 fi;;
"release edit") test -f "$MOCK/draft"; touch "$MOCK/public";;
*) exit 1;;
esac
EOF
cat > "$work/bin/curl" <<'EOF'
#!/bin/bash
test -f "$MOCK/public" && cp docs/index.html dist/live.html
EOF
chmod +x "$work/bin/"*
export PATH="$work/bin:$PATH" GH_TOKEN=mock GITHUB_REPOSITORY=local/Atashi GITHUB_REF=refs/heads/main
next=$(python3 -c "import plistlib; print(int(plistlib.load(open('desktop/Info.plist','rb'))['AtashiRelease'].split('.')[0])+1)")
for TAG in "v$next.0.0-rc.1" "v$next.0.0"; do
  export TAG MOCK=$work/$TAG
  mkdir "$MOCK"
  cp -R desktop scripts src build.mjs build-v1.mjs page-language.mjs package.json README.md README.ja.md README.en.md "$MOCK/"
  ln -s "$PWD/node_modules" "$MOCK/node_modules"
  (
    cd "$MOCK"; mkdir -p docs/v1 dist/release
    git init -q -b main
    git config commit.gpgsign false
    git config tag.gpgsign false
    git config user.name Test
    git config user.email test@example.org
    git add desktop scripts README.md README.ja.md README.en.md; git commit -qm initial; git tag -a "$TAG" -m test
    git init -q --bare "$MOCK/remote"; git remote add origin "$MOCK/remote"; git push -q origin main --tags
    export GITHUB_SHA=$(git rev-parse HEAD)
    python3 scripts/release.py site "$TAG"
    (cd dist/release; for suffix in macOS-arm64.zip Windows-x64.zip Ubuntu-amd64.deb; do echo "$suffix" > "Atashi-$TAG-$suffix"; done; sha256sum "Atashi-$TAG-macOS-arm64.zip" > "Atashi-$TAG-macOS-arm64.zip.sha256"; echo "stale  Atashi-$TAG-Windows-x64.zip" > SHA256SUMS)
    python3 scripts/release.py collect "$TAG"
    bash scripts/publish.sh
    if [[ $TAG == *-* ]]; then flag=--prerelease; else flag=--latest; fi
    grep -Fx "release edit $TAG --draft=false $flag" calls
    if [[ $TAG == *-* ]]; then
      ! grep -F 'pages/builds' calls || exit 1
      git diff --exit-code "$GITHUB_SHA" HEAD -- desktop/downloads.json docs README.md README.ja.md README.en.md
    else
      for readme in README.md README.ja.md README.en.md; do
        test "$(git show "HEAD:$readme" | grep -Fc "/download/$TAG/Atashi-$TAG-")" = 3
      done
      grep -F 'api -X POST repos/local/Atashi/pages/builds' calls
    fi
    grep -F 'release create' calls | grep -F 'release.json'
    test "$(git rev-parse HEAD)" = "$(git --git-dir=remote rev-parse main)"
  )
done
