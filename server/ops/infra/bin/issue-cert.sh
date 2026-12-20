#!/usr/bin/env bash
# Issue a Let's Encrypt certificate via HTTP-01 and install it into APISIX.
# acme.sh renews automatically and re-runs the APISIX deploy hook.
#
#   issue-cert.sh <domain> [<domain>...]
set -euo pipefail

[ $# -ge 1 ] || { echo "usage: $0 <domain> [<domain>...]" >&2; exit 2; }

for domain in "$@"; do
  rc=0
  docker exec acme acme.sh --issue -d "$domain" --standalone --httpport 80 \
    --server letsencrypt || rc=$?
  # acme.sh exits 2 when the existing certificate is still valid.
  [ "$rc" -eq 0 ] || [ "$rc" -eq 2 ] || exit "$rc"
  docker exec acme test -s "/acme.sh/${domain}_ecc/fullchain.cer" \
    || { echo "no certificate found for $domain" >&2; exit 1; }

  docker exec acme mkdir -p /acme.sh/deploy
  docker exec acme acme.sh --install-cert -d "$domain" --ecc \
    --key-file "/acme.sh/deploy/$domain.key" \
    --fullchain-file "/acme.sh/deploy/$domain.crt" \
    --reloadcmd "/usr/local/bin/deploy-apisix.sh $domain"
done
