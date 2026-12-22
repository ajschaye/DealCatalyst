#!/bin/sh
# Starts the built server from a folder that has only the production packages, and asks it for the deals.
# Needs `npm run build` first, and DATABASE_URL naming a database that has the tables.
set -eu

app=$(mktemp -d)
port=${PORT:-4320}
server=
trap '[ -z "$server" ] || kill "$server" 2>/dev/null || true; rm -r "$app"' EXIT

cp -R package.json package-lock.json dist "$app"
cd "$app"
npm ci --omit=dev --no-audit --no-fund
NODE_ENV=production PORT=$port HOST=127.0.0.1 node dist/index.js &
server=$!
curl --fail --silent --show-error --retry 20 --retry-delay 1 --retry-connrefused \
  --output /dev/null "http://127.0.0.1:$port/api/deals"
echo "The production server works."
