#!/usr/bin/env bash
# Trae la última versión de la skill Modern Web Guidance (GoogleChrome) a .claude/skills/.
set -euo pipefail
raiz="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git clone -q --depth 1 https://github.com/GoogleChrome/modern-web-guidance.git "$tmp/mwg"
sha="$(git -C "$tmp/mwg" rev-parse --short HEAD)"
destino="$raiz/.claude/skills/modern-web-guidance"
origen="$(cat "$destino/ORIGEN.md")"
rm -rf "$destino"
cp -r "$tmp/mwg/skills/modern-web-guidance" "$destino"
cp "$tmp/mwg/LICENSE" "$destino/LICENSE"
printf '%s\n' "$origen" | sed -E "s/commit [0-9a-f]+/commit $sha/" > "$destino/ORIGEN.md"
echo "Modern Web Guidance actualizada al commit $sha"
