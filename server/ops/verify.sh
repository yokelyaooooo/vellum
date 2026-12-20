#!/usr/bin/env bash
set -uo pipefail
cd /opt/infra
docker compose ps --format 'table {{.Name}}\t{{.Status}}'
docker inspect apisix --format 'apisix restarts={{.RestartCount}}'
echo "== apisix logs =="
docker logs apisix 2>&1 | grep -viE '^\S+ - - \[' | tail -8
echo "== isrvd logs =="
docker logs isrvd 2>&1 | grep -E 'WARN|ERROR|httpd' | tail -6
echo "== routing =="
for p in / /isrvd /isrvd/ /isrvd/api/overview/bootstrap; do
  printf '%-35s ' "$p"
  curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' -H 'Host: yokel.pro' "http://127.0.0.1$p"
done
curl -s -H 'Host: yokel.pro' http://127.0.0.1/isrvd/ | grep -o '<title>.*</title>'
echo "== listening =="
ss -tlnp | awk 'NR>1 {print $4}' | sort -u
