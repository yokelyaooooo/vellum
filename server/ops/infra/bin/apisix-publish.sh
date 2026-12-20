#!/usr/bin/env bash
# Publish a container on sdnet at https://<host>/<name>/ through APISIX.
#
#   apisix-publish.sh <name> <container:port> [--keep-prefix]
#
# By default the /<name> prefix is stripped before proxying, so the backend
# sees requests at "/". Pass --keep-prefix for apps that are configured with
# a base path of /<name>/ themselves.
#
# PROXY_TIMEOUT=<seconds> raises the upstream send/read timeout (default 60)
# for backends with long-running requests.
set -euo pipefail

name="${1:-}"
target="${2:-}"
mode="${3:-}"

if [[ ! "$name" =~ ^[a-z0-9][a-z0-9-]{0,40}$ ]] || [[ ! "$target" =~ ^[A-Za-z0-9._-]+:[0-9]{1,5}$ ]]; then
  echo "usage: $0 <name> <container:port> [--keep-prefix]" >&2
  exit 2
fi
case "$name" in acme-challenge) echo "reserved name: $name" >&2; exit 2 ;; esac

source /opt/infra/.env
api() {
  curl -fsS -X PUT "http://127.0.0.1:9180/apisix/admin/$1" \
    -H "X-API-KEY: $APISIX_ADMIN_KEY" -H 'Content-Type: application/json' -d "$2" >/dev/null
}

if [ "$mode" = "--keep-prefix" ]; then
  plugins='{}'
else
  plugins='{"proxy-rewrite":{"regex_uri":["^/'"$name"'/(.*)","/$1"]}}'
fi

timeout="${PROXY_TIMEOUT:-60}"
[[ "$timeout" =~ ^[0-9]{1,4}$ ]] || { echo "invalid PROXY_TIMEOUT: $timeout" >&2; exit 2; }

api "upstreams/$name" '{"name":"'"$name"'","type":"roundrobin","scheme":"http","pass_host":"pass","nodes":{"'"$target"'":1},"timeout":{"connect":10,"send":'"$timeout"',"read":'"$timeout"'}}'
api "routes/$name-slash" '{"name":"'"$name"'-slash","status":1,"uri":"/'"$name"'","plugins":{"redirect":{"uri":"/'"$name"'/","ret_code":301,"append_query_string":true}}}'
api "routes/$name" '{"name":"'"$name"'","status":1,"uri":"/'"$name"'/*","enable_websocket":true,"upstream_id":"'"$name"'","plugins":'"$plugins"'}'

echo "published /$name/ -> $target"
