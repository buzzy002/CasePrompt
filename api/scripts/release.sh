#!/bin/sh
# The release steps, run by every deployment before the API is replaced, and again at each
# start (scripts/start.sh). Stops at the first failure, with a non-zero exit code.
set -e
cd "$(dirname "$0")/.."

# OPS-033: the migrations first.
npm run db:deploy
# OPS-036, CASE-037: then every case file, and retire the cases without one. Never with
# --reset-games (CASE-036).
npm run case:load -- --all
