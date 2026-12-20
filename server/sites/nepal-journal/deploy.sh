#!/usr/bin/env bash
# Deploy nepal-journal. Expects /tmp/nepal-journal-site/{compose.yml,nginx.conf,html/}.
set -euo pipefail

SRC=/tmp/nepal-journal-site
DST=/srv/isrvd/container/nepal-journal

install -d -m 755 "$DST"
rm -rf "$DST/html"
cp -a "$SRC/html" "$SRC/compose.yml" "$SRC/nginx.conf" "$DST/"
find "$DST" -type d -exec chmod 755 {} +
find "$DST" -type f -exec chmod 644 {} +
find "$DST" -type f \( -name '*.yml' -o -name '*.conf' -o -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.json' -o -name '*.svg' \) -exec sed -i 's/\r$//' {} +
rm -rf "$SRC"

# Host firewall: temporary public port for IP access
if command -v ufw >/dev/null 2>&1; then
  ufw allow 1221/tcp comment 'nepal-journal temp' >/dev/null || true
fi

cd "$DST"
# force-recreate: replacing ./html changes the bind-mount inode; reload alone keeps the old empty mount
docker compose up -d --force-recreate --remove-orphans
docker exec nepal-journal nginx -s reload >/dev/null 2>&1 || true

echo "listening:"
ss -tlnp | awk '/:1221/ {print}'
echo "local check:"
curl -s -o /dev/null -w 'http://127.0.0.1:1221/ -> %{http_code}\n' http://127.0.0.1:1221/
curl -s http://127.0.0.1:1221/ | grep -o '<title>[^<]*</title>'
echo "public URL: http://1.12.43.238:1221/"
echo "NOTE: open TCP 1221 in Tencent Cloud security group if not already."
