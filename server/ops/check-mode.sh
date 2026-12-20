#!/usr/bin/env bash
set -uo pipefail
docker info --format 'Swarm={{.Swarm.LocalNodeState}}'
docker ps --format '{{.Names}}'
echo '--- isrvd env ---'
docker exec isrvd tr '\0' '\n' < /proc/1/environ 2>/dev/null | grep -E 'ISRVD' || true
docker inspect isrvd --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E 'ISRVD' || echo 'no ISRVD_* env'
echo '--- routes ---'
source /opt/infra/.env
curl -s http://127.0.0.1:9180/apisix/admin/routes -H "X-API-KEY: $APISIX_ADMIN_KEY" \
  | jq -r '.list[].value | [.name, (.uri // (.uris|tostring))] | @tsv'
