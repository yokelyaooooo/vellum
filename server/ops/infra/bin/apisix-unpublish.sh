#!/usr/bin/env bash
# Remove the routes and upstream created by apisix-publish.sh.
set -euo pipefail

name="${1:-}"
[[ "$name" =~ ^[a-z0-9][a-z0-9-]{0,40}$ ]] || { echo "usage: $0 <name>" >&2; exit 2; }

source /opt/infra/.env
for res in "routes/$name" "routes/$name-slash" "upstreams/$name"; do
  curl -sS -o /dev/null -w "DELETE $res %{http_code}\n" -X DELETE \
    "http://127.0.0.1:9180/apisix/admin/$res" -H "X-API-KEY: $APISIX_ADMIN_KEY"
done
