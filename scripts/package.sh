#!/bin/sh
# Builds the Chrome Web Store upload: dist/image-post-saver-<version>.zip
# Only the files the extension needs at runtime go into the package.
set -eu
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json)
out="dist/image-post-saver-$version.zip"
mkdir -p dist
rm -f "$out"
zip -q -X "$out" \
  manifest.json background.js content.js content.css \
  popup.html popup.js popup.css \
  icons/icon16.png icons/icon48.png icons/icon128.png
echo "$out"
unzip -l "$out"
