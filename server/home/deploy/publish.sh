#!/usr/bin/env bash
# Called by publish.ps1 as root, with a private upload directory as $1.
set -euo pipefail
umask 022
src=${1:?expected a staging directory}
[[ $src =~ ^/tmp/yokel-home\.[a-zA-Z0-9]+$ && $EUID == 0 ]]
[[ -s $src/dist/index.html && -s $src/dist/_yokel/eclipse.webp ]]
root=/opt/yokel-home
exec 9>/run/lock/yokel-home.lock
flock -n 9

# Use the existing gateway credentials only on the host. Neither the key nor
# the Docker socket is available to the static server.
source /opt/infra/.env
routes=http://127.0.0.1:9180/apisix/admin/routes
admin() {
  printf 'header = "X-API-KEY: %s"\n' "$APISIX_ADMIN_KEY" | curl -fsS --max-time 15 --config - "$@"
}
state=$(admin "$routes" | jq -er '
  [.list[].value] as $all |
  if any($all[]; .id != "yokel-home" and
    ((.uris // [.uri]) | any(. == "/" or . == "/*" or (. // "" | startswith("/_yokel")))))
  then error("root or asset path is already in use")
  elif any($all[]; .id == "yokel-home")
  then if any($all[]; .id == "yokel-home" and .host == "yokel.pro" and
      .name == "yokel-home" and (.uris | sort) == ["/", "/_yokel/*"])
    then "present" else error("route name is already in use") end
  else "new" end')

docker network inspect sdnet >/dev/null
if [[ -e $root && ! -f $root/route.json ]]; then
  echo "Not a managed homepage directory: $root" >&2
  exit 1
fi
install -d "$root/www/releases"
cd "$root"
flags=()
for file in compose.yaml nginx.conf route.json; do
  if ! cmp -s "$src/$file" "$file"; then
    if [[ $file == nginx.conf ]]; then flags+=(--force-recreate); fi
    install -m 644 "$src/$file" "$file"
  fi
done
docker compose config -q
docker compose run -T --rm --no-deps --entrypoint nginx yokel-home -t

hash=$(sha256sum "$src/dist/index.html" | cut -d' ' -f1)
release="releases/$(date -u +%Y%m%dT%H%M%SZ)-${hash:0:10}"
mkdir "www/$release"
cp -R "$src/dist/." "www/$release/"
chmod -R a+rX "www/$release"
old=$(readlink www/current || true)
created=false
switch_link() {
  ln -s "$1" "www/.$2-$$"
  mv -Tf "www/.$2-$$" "www/$2"
}
rollback() {
  local status=$?
  trap - EXIT
  set +e
  if [[ $created == true ]]; then
    admin -X DELETE "$routes/yokel-home" >/dev/null
  fi
  if [[ -n $old ]]; then
    switch_link "$old" current
  elif [[ $state == new ]]; then
    docker compose stop yokel-home
  fi
  echo "Homepage failed verification; reverted publication." >&2
  exit "$status"
}
trap rollback EXIT
if [[ -n $old ]]; then switch_link "$old" previous; fi
switch_link "$release" current
docker compose up -d --wait --wait-timeout 55 "${flags[@]}"
[[ $(docker inspect --format '{{len .HostConfig.PortBindings}}' yokel-home) == 0 ]]

if [[ $state == new ]]; then
  admin -X PUT -H 'Content-Type: application/json' --data-binary @route.json "$routes/yokel-home" >/dev/null
  created=true
fi
gateway() {
  curl -fsS --resolve yokel.pro:443:127.0.0.1 --retry 3 --retry-delay 1 --retry-all-errors \
    --max-time 8 "https://yokel.pro$1"
}
[[ $(gateway / | sha256sum | cut -d' ' -f1) == "$hash" ]]
gateway /_yokel/eclipse.webp >/dev/null
trap - EXIT
printf 'Live: %s  index: %s  APISIX: %s\n' "$release" "$hash" "$state"
docker compose ps --format '{{.Name}} {{.Status}} {{.Ports}}'
