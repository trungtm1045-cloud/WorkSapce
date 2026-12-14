$ErrorActionPreference = 'Stop'
$manifest = Join-Path $PSScriptRoot 'src-tauri\Cargo.toml'
$output = Join-Path $PSScriptRoot 'WorkSpace.exe'
cargo build --release --locked --manifest-path $manifest
if ($LASTEXITCODE) { throw 'Cargo build failed.' }
$metadata = cargo metadata --format-version 1 --no-deps --manifest-path $manifest | ConvertFrom-Json
if ($LASTEXITCODE) { throw 'Cargo metadata failed.' }
$source = Join-Path $metadata.target_directory 'release\workspace.exe'
try {
    Copy-Item -LiteralPath $source -Destination $output -Force
} catch {
    throw "Cannot replace WorkSpace.exe. Close the running application and retry. $_"
}
if ((Get-FileHash -LiteralPath $source).Hash -ne (Get-FileHash -LiteralPath $output).Hash) {
    throw 'Release checksum mismatch.'
}
Write-Output $output
