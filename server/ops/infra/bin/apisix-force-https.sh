#!/usr/bin/env bash
# Redirect all HTTP traffic to HTTPS, except ACME HTTP-01 challenges.
#
#   apisix-force-https.sh [off]
set -euo pipefail

source /opt/infra/.env
url="http://127.0.0.1:9180/apisix/admin/global_rules/force-https"

if [ "${1:-}" = "off" ]; then
  curl -fsS -X DELETE "$url" -H "X-API-KEY: $APISIX_ADMIN_KEY" >/dev/null
  echo "force-https disabled"
  exit 0
fi

curl -fsS -X PUT "$url" -H "X-API-KEY: $APISIX_ADMIN_KEY" -H 'Content-Type: application/json' -d '{
  "plugins": {
    "redirect": {
      "http_to_https": true,
      "_meta": { "filter": [["uri", "!", "~~", "^/\\.well-known/acme-challenge/"]] }
    }
  }
}' >/dev/null
echo "force-https enabled"
