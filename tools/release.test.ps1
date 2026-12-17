#requires -Version 7.4
param([string]$Folder,[ValidateSet('Personal','Production')][string]$Profile='Personal')
$ErrorActionPreference='Stop'
. "$PSScriptRoot/release-common.ps1"
$current=Get-WorkspaceVersion
$v=$current.Version
if(!$Folder){$Folder="$releaseRoot/dist/$v-$Profile"}
$package=(Resolve-Path -LiteralPath $Folder).Path
$m=Assert-ReleasePackage $package $v
if($m.profile -ne $Profile -or $m.android.versionCode -ne $current.Code){throw 'Profile or Android version code mismatch'}
Assert-PhoneLinkApk "$package/$($m.android.file)" $v $current.Code $m.android.signer $env:JAVA_HOME
$archive=Join-Path (Split-Path $package -Parent) "WorkSpace-PhoneLink-$v-$Profile.zip"
$test=Join-Path $releaseRoot ('src-tauri/target/release-check-'+[guid]::NewGuid())
$zip=[IO.Compression.ZipFile]::OpenRead($archive)
try{
    $expected='WorkSpace.exe',$m.android.file,'release.json','release.sig','SHA256'
    if($zip.Entries.Count -ne 5 -or (Compare-Object $expected $zip.Entries.FullName -CaseSensitive)){throw 'Unexpected file in release archive'}
    foreach($e in $zip.Entries){
        if($e.Length -ne (Get-Item -LiteralPath (Join-Path $package $e.FullName)).Length){throw 'Unexpected size in archive'}
    }
}finally{$zip.Dispose()}
[IO.Compression.ZipFile]::ExtractToDirectory($archive,$test)
$null=Assert-ReleasePackage $test $v
Write-Output 'PASS ZIP allow-list, signature, version, Android signer and hashes'
function Assert-InvalidPackage([string]$Case,[string]$ExpectedMessage,[scriptblock]$Run){
    try{& $Run|Out-Null}catch{
        if($_.Exception.Message -notlike "*$ExpectedMessage*"){throw}
        Write-Output "PASS rejected $Case"
        return
    }
    throw "Verification incorrectly accepted $Case"
}
foreach($name in $expected){
    $path=Join-Path $test $name
    $content=[IO.File]::ReadAllBytes($path)
    $content[0]=$content[0] -bxor 1
    [IO.File]::WriteAllBytes($path,$content)
    $reason=if($name -eq 'SHA256'){'checksum mismatch'}elseif($name -like 'release.*'){'Invalid release signature'}else{'hash mismatch'}
    Assert-InvalidPackage "modified $name" $reason {Assert-ReleasePackage $test $v}
    Copy-Item -LiteralPath (Join-Path $package $name) -Destination $path -Force
}
Assert-InvalidPackage 'wrong version' 'Wrong release' {Assert-ReleasePackage $test '0.0.0'}
Assert-InvalidPackage 'wrong APK signer' 'Wrong APK signer' {Assert-PhoneLinkApk "$test/$($m.android.file)" $v $current.Code ('0'*64) $env:JAVA_HOME}
$null=Assert-ReleasePackage $test $v
Write-Output "Verified extracted copy at $test"