#requires -Version 7.4
# One-time operation for the release maintainer. Never regenerate on an ordinary build.
$ErrorActionPreference='Stop'
$dir=Join-Path $env:LOCALAPPDATA 'WorkSpace-Signing'
$key=Join-Path $dir 'portable.dpapi'
$public=Join-Path $PSScriptRoot '../src-tauri/release-public.der'
if((Test-Path -LiteralPath $public) -or (Test-Path -LiteralPath $key)){throw 'A public or private key already exists. Do not rotate it with this script.'}
$null=New-Item -ItemType Directory -Path $dir -Force
$rsa=[Security.Cryptography.RSA]::Create(3072)
try{
    $secret=$rsa.ExportPkcs8PrivateKey()
    $protected=[Security.Cryptography.ProtectedData]::Protect($secret,$null,'CurrentUser')
    $stream=[IO.File]::Open($key,'CreateNew','Write','None')
    try{$stream.Write($protected)}finally{$stream.Dispose()}
    $stream=[IO.File]::Open($public,'CreateNew','Write','None')
    try{$stream.Write($rsa.ExportRSAPublicKey())}finally{$stream.Dispose()}
} finally {
    if($secret){[Array]::Clear($secret,0,$secret.Length)}
    $rsa.Dispose()
}
Get-FileHash -LiteralPath $public |Format-List Hash