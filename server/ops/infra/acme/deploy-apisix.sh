#!/bin/sh
# acme.sh reloadcmd: push the installed certificate for <domain> into APISIX.
set -eu

domain="$1"
crt="/acme.sh/deploy/$domain.crt"
key="/acme.sh/deploy/$domain.key"
admin_key=$(cat /run/secrets/apisix_admin_key)

json_escape() { awk 'BEGIN { ORS = "\\n" } { gsub(/"/, "\\\""); print }' "$1"; }

body=$(printf '{"snis":["%s"],"cert":"%s","key":"%s"}' \
  "$domain" "$(json_escape "$crt")" "$(json_escape "$key")")

curl -fsS -X PUT "http://apisix:9180/apisix/admin/ssls/$(echo "$domain" | tr . -)" \
  -H "X-API-KEY: $admin_key" -H 'Content-Type: application/json' \
  -d "$body" >/dev/null

echo "certificate for $domain deployed to APISIX"
