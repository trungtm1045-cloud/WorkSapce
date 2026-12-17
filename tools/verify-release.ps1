#requires -Version 7.4
param([Parameter(Mandatory)][string]$Folder,[string]$Version)
$ErrorActionPreference='Stop'
. "$PSScriptRoot/release-common.ps1"
if(!$Version){$Version=(Get-WorkspaceVersion).Version}
$verified=Assert-ReleasePackage (Resolve-Path -LiteralPath $Folder).Path $Version
Write-Output "OK | $($verified.profile) $Version | release signature and SHA-256 verified"
Write-Output "Windows Authenticode: $($verified.windows.authenticode)"
Write-Output "Android signer SHA-256: $($verified.android.signer)"
