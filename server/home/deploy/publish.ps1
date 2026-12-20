$ErrorActionPreference = 'Stop'
$remote = 'yokel-pro'
$options = @('-o', 'BatchMode=yes', '-o', 'ConnectTimeout=12')
$build = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist'
if (-not (Test-Path (Join-Path $build 'index.html'))) { throw 'Run npm run build first.' }

$stage = (ssh @options $remote 'mktemp -d /tmp/yokel-home.XXXXXXXX')
if ($LASTEXITCODE -ne 0 -or $stage -notmatch '^/tmp/yokel-home\.[a-zA-Z0-9]{8}$') {
    throw 'Could not create a private staging directory.'
}
try {
    scp @options -qr $build "$PSScriptRoot/compose.yaml" "$PSScriptRoot/nginx.conf" `
        "$PSScriptRoot/route.json" "$PSScriptRoot/publish.sh" "${remote}:$stage/"
    if ($LASTEXITCODE -ne 0) { throw 'Upload failed.' }
    ssh @options $remote "cd '$stage' && tr -d '\r' < publish.sh > release.sh && bash -n release.sh && sudo -n bash release.sh '$stage'"
    if ($LASTEXITCODE -ne 0) { throw 'Release failed.' }
} finally {
    ssh @options $remote "rm -rf -- '$stage'"
}
