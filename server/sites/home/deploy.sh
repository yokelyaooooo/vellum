#!/usr/bin/env bash
# Deploy the yokel.pro homepage. Run as root on the server with the site
# uploaded to /tmp/home-site (compose.yml, nginx.conf, html/).
set -euo pipefail

SRC=/tmp/home-site
DST=/srv/isrvd/container/home

install -d -m 755 "$DST"
rm -rf "$DST/html"
cp -r "$SRC/html" "$SRC/compose.yml" "$SRC/nginx.conf" "$DST/"
find "$DST" -type d -exec chmod 755 {} +
find "$DST" -type f -exec chmod 644 {} +
find "$DST" -type f \( -name '*.yml' -o -name '*.conf' -o -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' \) -exec sed -i 's/\r$//' {} +
rm -rf "$SRC"

cd "$DST"
docker compose up -d --remove-orphans
docker exec home nginx -s reload >/dev/null 2>&1 || true

source /opt/infra/.env
api() {
  curl -fsS -X PUT "http://127.0.0.1:9180/apisix/admin/$1" \
    -H "X-API-KEY: $APISIX_ADMIN_KEY" -H 'Content-Type: application/json' -d "$2" >/dev/null
}
api upstreams/home '{"name":"home","type":"roundrobin","scheme":"http","pass_host":"pass","nodes":{"home:80":1}}'
# "/*" is the catch-all: deeper prefixes such as /isrvd/* still win in APISIX's radixtree matching.
api routes/home '{"name":"home","desc":"yokel.pro 主页（兜底路由）","status":1,"uri":"/*","upstream_id":"home"}'

echo "homepage deployed"
