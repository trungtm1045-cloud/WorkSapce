#requires -Version 7.4
param(
    [ValidateSet('Personal','Production')][string]$Profile='Personal',
    [string]$InputDirectory,
    [string]$OutputDirectory,
    [string]$AndroidSigner,
    [string]$WindowsThumbprint,
    [string]$Jdk=$env:JAVA_HOME
)
$ErrorActionPreference='Stop'
. "$PSScriptRoot/release-common.ps1"
$release=Get-WorkspaceVersion
$version=$release.Version
$apk="PhoneLink-$version.apk"
if($Profile -eq 'Personal'){
    if($AndroidSigner -or $WindowsThumbprint){throw 'For public releases use -Profile Production'}
    $AndroidSigner=$personalSigner
    if(!$InputDirectory){$InputDirectory=$releaseRoot}
}else{
    if($AndroidSigner -notmatch '^[0-9a-f]{64}$' -or $AndroidSigner -eq $personalSigner -or $WindowsThumbprint -notmatch '^[0-9a-f]{40}$'){
        throw 'Production requires pinned Windows and Android production certificates'
    }
    if(!$InputDirectory){$InputDirectory="$releaseRoot/src-tauri/target/production"}
}
if(!$OutputDirectory){$OutputDirectory="$releaseRoot/dist"}
$folderName="$version-$Profile"
$zipName="WorkSpace-PhoneLink-$folderName.zip"
$null=New-Item -ItemType Directory -Path $OutputDirectory -Force
$OutputDirectory=(Resolve-Path -LiteralPath $OutputDirectory).Path
$destination=Join-Path $OutputDirectory $folderName
$archive=Join-Path $OutputDirectory $zipName
if((Test-Path -LiteralPath $destination) -or (Test-Path -LiteralPath $archive)){throw 'Release already exists. Use a new output folder or version.'}
$stage=Join-Path $OutputDirectory ('.staging-'+[guid]::NewGuid())
$null=New-Item -ItemType Directory -Path $stage
foreach($name in 'WorkSpace.exe',$apk){
    $inputPath=Join-Path $InputDirectory $name
    $null=Get-ReleaseFileInfo $inputPath
    Copy-Item -LiteralPath $inputPath -Destination "$stage/$name"
}
$exe=Get-Item -LiteralPath "$stage/WorkSpace.exe"
if($exe.VersionInfo.ProductVersion -ne $version -or $exe.VersionInfo.FileVersion -ne $version -or $exe.Length -gt 100MB){throw 'Wrong Windows binary or version'}
$auth=Get-AuthenticodeSignature -LiteralPath $exe.FullName
if($Profile -eq 'Production' -and ($auth.Status -ne 'Valid' -or !$auth.TimeStamperCertificate -or $auth.SignerCertificate.Thumbprint -ne $WindowsThumbprint)){
    throw 'Production requires the specified Authenticode signature and timestamp'
}
if($auth.Status -notin @('Valid','NotSigned')){throw "Unverified Windows signature: $($auth.Status)"}
Assert-PhoneLinkApk "$stage/$apk" $version $release.Code $AndroidSigner $Jdk
$windows=Get-ReleaseFileInfo $exe.FullName
$windows.signer=$auth.SignerCertificate.Thumbprint
$windows.authenticode=$auth.Status.ToString()
$android=Get-ReleaseFileInfo "$stage/$apk"
$android.signer=$AndroidSigner
$android.package='com.modozu.phonelink'
$android.versionCode=$release.Code
$manifest=[ordered]@{
    schema=1
    product='com.modozu.workspace'
    version=$version
    profile=$Profile
    windows=$windows
    android=$android
}
$raw=[Text.Encoding]::UTF8.GetBytes(($manifest|ConvertTo-Json -Depth 4 -Compress))
$key=Join-Path $env:LOCALAPPDATA 'WorkSpace-Signing/portable.dpapi'
$rsa=[Security.Cryptography.RSA]::Create()
try{
    $private=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($key),$null,'CurrentUser')
    $used=0
    $rsa.ImportPkcs8PrivateKey($private,[ref]$used)
    $public=[IO.File]::ReadAllBytes("$releaseRoot/src-tauri/release-public.der")
    if([Convert]::ToBase64String($public) -cne [Convert]::ToBase64String($rsa.ExportRSAPublicKey())){throw 'Release key does not match embedded public key'}
    $sig=$rsa.SignData($raw,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
}finally{
    if($private){[Array]::Clear($private,0,$private.Length)}
    $rsa.Dispose()
}
[IO.File]::WriteAllBytes("$stage/release.json",$raw)
[IO.File]::WriteAllBytes("$stage/release.sig",$sig)
[IO.File]::WriteAllText("$stage/SHA256",$windows.sha256,[Text.Encoding]::ASCII)
$null=Assert-ReleasePackage $stage $version
# Explicit allow-list. Never archive the repository or the key directories.
$tempZip="$stage.zip"
$zip=[IO.Compression.ZipFile]::Open($tempZip,'Create')
try{
    foreach($name in 'WorkSpace.exe',$apk,'release.json','release.sig','SHA256'){
        $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,"$stage/$name",$name)
    }
}finally{$zip.Dispose()}
[IO.Directory]::Move($stage,$destination)
[IO.File]::Move($tempZip,$archive)
Write-Output "Verified $Profile $version | Authenticode $($auth.Status)"
Write-Output $archive
