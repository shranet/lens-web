#!/bin/sh
# typecheck + lint + test + build — konteynerda; node_modules va dist anonim volume da va konteyner bilan öçadi.
# npm keşi — hamma loyihalar uçun umumiy devcache-npm. USB modemda: OFFLINE=1 scripts/check.sh
set -eu
cd "$(dirname "$0")/.."
mode=--prefer-offline
[ "${OFFLINE:-}" = 1 ] && mode=--offline
docker run --rm --name "slens-web-check-$$" -v "$PWD":/app -v /app/node_modules -v /app/dist -v devcache-npm:/root/.npm -w /app \
  node:24.22.1-trixie-slim sh -c "npm ci $mode --ignore-scripts --no-audit --no-fund >/dev/null && npm rebuild esbuild >/dev/null \
    && npm run typecheck && npm run lint && npm test && npm run build"
