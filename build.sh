#!/usr/bin/env bash
# Builds the demo of Komora into dist/: Komora's own web app, with a pretend server in the browser.
#
#   ./build.sh                     # from ../app, branch main
#   KOMORA_APP=/path/to/komora KOMORA_REF=v0.0.1 ./build.sh
#
# The app is taken from git (not from the working copy), so local changes there never leak in.
set -euo pipefail

SITE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "${KOMORA_APP:-$SITE/../app}" && pwd)"
REF="${KOMORA_REF:-main}"
WORK="$SITE/.build"
OUT="$SITE/dist"

echo "Taking frontend/ from $APP at $REF"
rm -rf "$WORK"
mkdir -p "$WORK"
git -C "$APP" archive "$REF" frontend backend/src/komora/sample_data/photos | tar -x -C "$WORK"
FRONTEND="$WORK/frontend"

# The demo layer: a few files of our own, next to the app's, and the sample photos.
cp -R "$SITE/demo" "$FRONTEND/src/demo"
mkdir -p "$FRONTEND/public/demo-photos"
cp "$WORK"/backend/src/komora/sample_data/photos/*.webp "$FRONTEND/public/demo-photos/"

# Start the page from the demo's entry point, which starts the app after the pretend server.
sed -e 's#/src/main.tsx#/src/demo/main.tsx#' \
  -e 's#<title>Komora</title>#<title>Komora · demo</title>#' \
  "$FRONTEND/index.html" > "$FRONTEND/index.demo.html"
mv "$FRONTEND/index.demo.html" "$FRONTEND/index.html"
grep -q '/src/demo/main.tsx' "$FRONTEND/index.html" || {
  echo "index.html no longer loads /src/main.tsx: update build.sh" >&2
  exit 1
}

cd "$FRONTEND"
npm ci --no-audit --no-fund --loglevel=error
if [[ "${SKIP_TYPECHECK:-}" != 1 ]]; then
  npx tsc -b # The app's own check, which now covers the demo files too.
fi
npx vite build --outDir "$OUT" --emptyOutDir

# GitHub Pages has no fallback for single-page apps: its 404 page is the app too, so that deep
# links such as /items/... work. .nojekyll serves files as they are.
cp "$OUT/index.html" "$OUT/404.html"
touch "$OUT/.nojekyll"
echo "Built $OUT"
