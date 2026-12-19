#requires -Version 7.4
# Local packaging by default. Only -Push contacts GitHub.
param([switch]$Push,[ValidateSet('Personal','Production')][string]$Profile='Personal',[string]$Folder)
$ErrorActionPreference='Stop'
. "$PSScriptRoot/release-common.ps1"
$version=(Get-WorkspaceVersion).Version
if(!$Folder){$Folder="$releaseRoot/dist/$version-$Profile"}
$base=(Resolve-Path -LiteralPath $Folder).Path
$verified=Assert-ReleasePackage $base $version
if($verified.profile -ne $Profile){throw 'Release profile mismatch'}
$hash=$verified.windows.sha256
$tag = "portable-v$version"
$source = 'https://github.com/trungtm1045-cloud/WorkSapce.git'
# Orphan commit keeps binaries off main. No checkout, staging or tag changes in the source repo.
$repo = Join-Path ([IO.Path]::GetTempPath()) ("workspace-release-" + [guid]::NewGuid())
git init --quiet --bare $repo
if ($LASTEXITCODE) { throw 'Cannot initialize release repository.' }
try {
    # Avoid piping text to mktree: Windows CRLF can append CR to each filename.
    $blobs=@{}
    foreach($name in 'WorkSpace.exe',$verified.android.file,'SHA256','release.json','release.sig'){
        $blob=git -C $repo hash-object -w --no-filters -- (Join-Path $base $name)
        if($LASTEXITCODE){throw "Cannot package $name"}
        $blobs[$name]=$blob
        git -C $repo update-index --add --cacheinfo "100644,$blob,$name"
        if($LASTEXITCODE){throw "Cannot index $name"}
    }
    $tree=git -C $repo write-tree
    if ($LASTEXITCODE) { throw 'Cannot create release tree.' }
    $commit = git -C $repo commit-tree $tree -m "build(release): publish WorkSpace $version for Windows"
    if ($LASTEXITCODE) { throw 'Cannot create release commit.' }
    git -C $repo tag --no-sign $tag $commit
    if ($LASTEXITCODE) { throw 'Cannot create release tag.' }
    foreach($name in $blobs.Keys){
        $actual=git -C $repo rev-parse --verify "${tag}:$name"
        if($LASTEXITCODE -or $actual -cne $blobs[$name]){throw "Invalid release entry: $name"}
    }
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
