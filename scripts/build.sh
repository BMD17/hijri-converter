#!/usr/bin/env bash
# Collect the files the site needs into _site/ (what GitHub Pages serves).
# Pass a version (e.g. the commit id) to give the offline cache a fresh name.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site && mkdir _site
cp -r index.html app.js calendar.js astrolabe.js i18n.js ics.js card.js sw.js \
      manifest.webmanifest og.png icons fonts seo.css seo.js .nojekyll _site/
VER="${1:-${VERCEL_GIT_COMMIT_SHA:-dev}}"
sed -i "s/const VERSION = 'dev'/const VERSION = '${VER:0:8}'/" _site/sw.js
node scripts/seo.mjs _site
echo "built _site ($(du -sh _site | cut -f1))"
