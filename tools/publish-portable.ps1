# Build first with ./build-release.ps1. Only -Push contacts GitHub.
param([switch]$Push)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$exe = Get-Item -LiteralPath (Join-Path $root 'WorkSpace.exe')
$version = (Get-Content -Raw -LiteralPath (Join-Path $root 'src-tauri\tauri.conf.json') | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$' -or $exe.VersionInfo.ProductVersion -ne $version) {
    throw "Version mismatch. Expected $version, found $($exe.VersionInfo.ProductVersion). Rebuild WorkSpace.exe."
}
$tag = "portable-v$version"
$source = 'https://github.com/trungtm1045-cloud/WorkSapce.git'
$hash = (Get-FileHash -LiteralPath $exe.FullName -Algorithm SHA256).Hash
# Orphan commit keeps binaries off main. No checkout, staging or tag changes in the source repo.
$repo = Join-Path ([IO.Path]::GetTempPath()) ("workspace-release-" + [guid]::NewGuid())
git init --quiet --bare $repo
if ($LASTEXITCODE) { throw 'Cannot initialize release repository.' }
try {
    $blob = git -C $repo hash-object -w --no-filters -- $exe.FullName
    if ($LASTEXITCODE) { throw 'Cannot package EXE.' }
    $checksum = $hash | git -C $repo hash-object -w --stdin
    if ($LASTEXITCODE) { throw 'Cannot package checksum.' }
    $tree = @("100644 blob $checksum`tSHA256","100644 blob $blob`tWorkSpace.exe") | git -C $repo mktree
    if ($LASTEXITCODE) { throw 'Cannot create release tree.' }
    $commit = git -C $repo commit-tree $tree -m "build(release): publish WorkSpace $version for Windows"
    if ($LASTEXITCODE) { throw 'Cannot create release commit.' }
    git -C $repo tag --no-sign $tag $commit
    if ($LASTEXITCODE) { throw 'Cannot create release tag.' }
    Write-Output "$tag SHA256 $hash"
    if ($Push) {
        git -C $repo push $source "refs/tags/$tag"
        if ($LASTEXITCODE) { throw 'Push failed. Never overwrite an existing release tag.' }
    } else {
        Write-Output "Dry run only. Use -Push to publish."
    }
} finally {
    $resolved = (Resolve-Path -LiteralPath $repo).Path
    if ($resolved -eq [IO.Path]::GetFullPath($repo) -and (Split-Path $resolved -Leaf) -match '^workspace-release-[0-9a-f-]{36}$') {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
