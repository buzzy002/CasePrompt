#!/bin/sh
# The default command of the API image: release, then start the API. The API accepts no
# request before the migrations and the cases are in place (OPS-033, OPS-036).
set -e
cd "$(dirname "$0")/.."

sh scripts/release.sh
exec node dist/main.js
