#!/usr/bin/env bash
# A fresh local database for the end-to-end tests, in .wrangler/e2e.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf .wrangler/e2e
npx wrangler d1 migrations apply household --local --persist-to .wrangler/e2e > /dev/null
npx wrangler d1 execute household --local --persist-to .wrangler/e2e --file=e2e/fixtures.sql > /dev/null
