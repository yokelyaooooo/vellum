#!/usr/bin/env bash
# Idempotent setup of the gateway stack. Run as root from /opt/infra.
set -euo pipefail

INFRA=/opt/infra
DATA=/srv/isrvd
cd "$INFRA"

find . -type f \( -name '*.sh' -o -name '*.yaml' -o -name '*.yml' \) -exec sed -i 's/\r$//' {} +
chmod 755 bin/*.sh acme/*.sh bootstrap.sh

# Secrets
if [ ! -s .env ]; then
  printf 'APISIX_ADMIN_KEY=%s\n' "$(openssl rand -hex 24)" > .env
fi
chmod 600 .env
source .env
install -d -m 700 secrets
printf '%s' "$APISIX_ADMIN_KEY" > secrets/apisix_admin_key
chmod 600 secrets/apisix_admin_key

# Data layout
install -d -m 755 "$DATA" "$DATA/apisix" "$DATA/acme"
install -d -m 700 "$DATA/etcd"
install -m 644 apisix/config.yaml "$DATA/apisix/config.yaml"

if [ ! -e "$DATA/isrvd.yml" ]; then
  admin_pass=$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-20)
  umask 077
  cat > "$DATA/isrvd.yml" <<EOF
server:
  title: yokel.pro
  listenAddr: :8080
  rootDirectory: /srv/isrvd/
  maxUploadSize: 104857600
  allowedOrigins: []
  jwtExpiration: 86400
password:
  disabled: false
  minLength: 8
passkey:
  enabled: false
  rpName: iSrvd
  rpId: yokel.pro
  rpOrigins:
    - https://yokel.pro
  timeout: 60000
apisix:
  adminUrl: http://apisix:9180/apisix/admin
  adminKey: $APISIX_ADMIN_KEY
docker:
  host: unix:///var/run/docker.sock
  containerRoot: container/
  registries: []
marketplace:
  url: https://apps.rehi.org
members:
  - username: admin
    password: $admin_pass
    homeDirectory: .
    founder: true
EOF
  printf '%s\n' "$admin_pass" > /root/isrvd-admin-password
  chmod 600 /root/isrvd-admin-password
  umask 022
fi

docker network inspect sdnet >/dev/null 2>&1 || docker network create sdnet >/dev/null
docker compose up -d --remove-orphans

echo "waiting for APISIX admin API..."
for _ in $(seq 1 60); do
  curl -fsS -o /dev/null http://127.0.0.1:9180/apisix/admin/routes -H "X-API-KEY: $APISIX_ADMIN_KEY" && break
  sleep 2
done
curl -fsS -o /dev/null http://127.0.0.1:9180/apisix/admin/routes -H "X-API-KEY: $APISIX_ADMIN_KEY"

# ACME HTTP-01 challenges go to the acme.sh standalone listener.
curl -fsS -X PUT http://127.0.0.1:9180/apisix/admin/routes/acme-challenge \
  -H "X-API-KEY: $APISIX_ADMIN_KEY" -H 'Content-Type: application/json' -d '{
    "name": "acme-challenge",
    "status": 1,
    "uri": "/.well-known/acme-challenge/*",
    "priority": 100,
    "upstream": { "type": "roundrobin", "nodes": { "acme:80": 1 } }
  }' >/dev/null

# Image pulls and compose deploys are synchronous requests in isrvd.
PROXY_TIMEOUT=900 bin/apisix-publish.sh isrvd isrvd:8080

docker compose ps --format 'table {{.Name}}\t{{.Status}}\t{{.Ports}}'
