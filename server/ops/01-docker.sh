#!/usr/bin/env bash
# Install Docker CE from the Tencent mirror and apply daemon defaults.
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive
MIRROR=https://mirrors.tencent.com/docker-ce

if ! command -v docker >/dev/null 2>&1; then
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl gnupg jq >/dev/null
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "$MIRROR/linux/ubuntu/gpg" | gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  . /etc/os-release
  cat > /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: $MIRROR/linux/ubuntu
Suites: $VERSION_CODENAME
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.gpg
EOF
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
fi

mkdir -p /etc/docker
cat > /etc/docker/daemon.json <<'EOF'
{
  "registry-mirrors": ["https://mirror.ccs.tencentyun.com"],
  "ip": "127.0.0.1",
  "log-driver": "json-file",
  "log-opts": { "max-size": "20m", "max-file": "5" },
  "live-restore": true
}
EOF

systemctl enable docker >/dev/null 2>&1
systemctl restart docker
usermod -aG docker ubuntu

docker network inspect sdnet >/dev/null 2>&1 || docker network create sdnet >/dev/null

docker version --format 'docker {{.Server.Version}}'
docker compose version
docker info --format 'mirrors={{.RegistryConfig.Mirrors}}'
docker network ls --filter name=sdnet --format '{{.Name}} {{.Driver}}'
