param(
    [ValidatePattern('^[a-fA-F0-9]{40}$')][string]$SigningThumbprint,
    [string]$TimestampServer
)
$ErrorActionPreference = 'Stop'
if ($TimestampServer -and !$SigningThumbprint) { throw 'SigningThumbprint is required for timestamping.' }
if ($SigningThumbprint) {
    $cert = Get-ChildItem Cert:\CurrentUser\My,Cert:\LocalMachine\My -CodeSigningCert |
        Where-Object { $_.Thumbprint -eq $SigningThumbprint -and $_.HasPrivateKey -and $_.NotBefore -le (Get-Date) -and $_.NotAfter -gt (Get-Date) } |
        Select-Object -First 1
    if (!$cert) { throw 'No matching valid code signing certificate with a private key.' }
}
$manifest = Join-Path $PSScriptRoot 'src-tauri\Cargo.toml'
$output = Join-Path $PSScriptRoot 'WorkSpace.exe'
cargo build --release --locked --manifest-path $manifest
if ($LASTEXITCODE) { throw 'Cargo build failed.' }
$metadata = cargo metadata --format-version 1 --no-deps --manifest-path $manifest | ConvertFrom-Json
if ($LASTEXITCODE) { throw 'Cargo metadata failed.' }
$source = Join-Path $metadata.target_directory 'release\workspace.exe'
if ($SigningThumbprint) {
    $options = @{ FilePath = $source; Certificate = $cert; HashAlgorithm = 'SHA256' }
    if ($TimestampServer) { $options.TimestampServer = $TimestampServer }
    $null = Set-AuthenticodeSignature @options
    $signature = Get-AuthenticodeSignature -FilePath $source
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Thumbprint -ne $SigningThumbprint) {
        throw 'Authenticode signature verification failed.'
    }
    if ($TimestampServer -and !$signature.TimeStamperCertificate) { throw 'Timestamp verification failed.' }
} else {
    Write-Warning 'No signing certificate specified. No Authenticode signature will be added.'
}
try {
    Copy-Item -LiteralPath $source -Destination $output -Force
} catch {
    throw "Cannot replace WorkSpace.exe. Close the running application and retry. $_"
}
if ((Get-FileHash -LiteralPath $source).Hash -ne (Get-FileHash -LiteralPath $output).Hash) {
    throw 'Release checksum mismatch.'
}
Write-Output $output
