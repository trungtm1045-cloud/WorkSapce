#requires -Version 7.4
# No private key access here. Safe to use on a verifier machine.
$releaseRoot=Split-Path $PSScriptRoot -Parent
$personalSigner='718be5583cce13f012a8cc7cbcf7133081072001efd7636545f6fd6e72e5dd7b'
function Get-WorkspaceVersion {
    $config=Get-Content -LiteralPath "$releaseRoot/src-tauri/tauri.conf.json" -Raw|ConvertFrom-Json
    $version=$config.version
    if($version -notmatch '^\d+\.\d+\.\d+$' -or $config.app.windows[0].title -cne "WorkSpace ($version)"){throw 'Invalid desktop version'}
    [xml]$manifest=Get-Content -LiteralPath "$releaseRoot/mobile/android/AndroidManifest.xml" -Raw
    if($manifest.manifest.package -cne 'com.modozu.phonelink' -or $manifest.manifest.versionName -cne $version -or [int]$manifest.manifest.versionCode -lt 1){throw 'Android version mismatch'}
    $checks=@{
        'src-tauri/Cargo.toml'="version = ""$version"""
        'src-tauri/Cargo.lock'="name = ""workspace""" + [char]10 + "version = ""$version"""
        'ui/index.html'="<title>WorkSpace ($version)</title>"
        'ui/app.js'="version:""$version · preview"""
    }
    foreach($path in $checks.Keys){
        $source=(Get-Content -LiteralPath "$releaseRoot/$path" -Raw)
        if(!$source.Replace([string][char]13,'').Contains($checks[$path])){throw "Version mismatch in $path"}
    }
    return [pscustomobject]@{Version=$version;Code=[int]$manifest.manifest.versionCode}
}

function Assert-PhoneLinkApk([string]$File,[string]$Version,[int]$Code,[string]$Signer,[string]$Jdk){
    if(!$Jdk){$Jdk='C:\Program Files\JetBrains\DataGrip 2026.3.0.1\jbr'}
    $sdk="$releaseRoot/src-tauri/target/phone-sdk/android-15"
    $details=& "$Jdk/bin/java.exe" -jar "$sdk/lib/apksigner.jar" verify --verbose --print-certs $File
    if($LASTEXITCODE){throw 'APK signature verification failed'}
    $report=$details -join [char]10
    if($report -notmatch '(?m)^Number of signers: 1$' -or
        $report -notmatch '(?m)^Verified using v2 scheme .*: true$' -or
        $report -notmatch '(?m)^Verified using v3 scheme .*: true$' -or
        $report -notmatch '(?m)^Signer #1 certificate SHA-256 digest: ([0-9a-f]{64})$' -or $Matches[1] -ne $Signer){
        throw 'Wrong APK signer or signing scheme'
    }
    & "$sdk/zipalign.exe" -c -p 4 $File
    if($LASTEXITCODE){throw 'APK alignment check failed'}
    $badging=& "$sdk/aapt.exe" dump badging $File
    if($LASTEXITCODE -or !$badging[0].StartsWith("package: name='com.modozu.phonelink' versionCode='$Code' versionName='$Version' ")){
        throw 'APK package or version mismatch'
    }
    if($badging -match '^application-debuggable'){throw 'Debuggable APK rejected'}
}
function Assert-ReleaseSignature([byte[]]$Manifest,[byte[]]$Signature){
    $rsa=[Security.Cryptography.RSA]::Create()
    try{
        $used=0
        $public=[IO.File]::ReadAllBytes("$releaseRoot/src-tauri/release-public.der")
        $rsa.ImportRSAPublicKey($public,[ref]$used)
        if($used -ne $public.Length -or $rsa.KeySize -ne 3072 -or !$rsa.VerifyData($Manifest,$Signature,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)){
            throw 'Invalid release signature'
        }
    }finally{$rsa.Dispose()}
}
function Get-ReleaseFileInfo([string]$File){
    $item=Get-Item -LiteralPath $File
    if($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.Length -lt 2){throw "Invalid release file $File"}
    return [ordered]@{file=$item.Name;size=$item.Length;sha256=(Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash}
}
function Assert-ReleasePackage([string]$Folder,[string]$Version){
    $raw=[IO.File]::ReadAllBytes("$Folder/release.json")
    $sig=[IO.File]::ReadAllBytes("$Folder/release.sig")
    Assert-ReleaseSignature $raw $sig
    $m=[Text.Encoding]::UTF8.GetString($raw)|ConvertFrom-Json
    if($m.schema -ne 1 -or $m.product -cne 'com.modozu.workspace' -or $m.version -cne $Version -or
        $m.windows.file -cne 'WorkSpace.exe' -or $m.android.file -cne "PhoneLink-$Version.apk" -or $m.android.package -cne 'com.modozu.phonelink' -or
        $m.profile -notin @('Personal','Production')){throw 'Wrong release or product'}
    foreach($entry in $m.windows,$m.android){
        $actual=Get-ReleaseFileInfo "$Folder/$($entry.file)"
        if($actual.size -ne $entry.size -or $actual.sha256 -ne $entry.sha256){throw "Release hash mismatch for $($entry.file)"}
    }
    if((Get-Content -LiteralPath "$Folder/SHA256" -Raw).Trim() -ne $m.windows.sha256){throw 'Legacy checksum mismatch'}
    if($m.profile -eq 'Production'){
        $auth=Get-AuthenticodeSignature -LiteralPath "$Folder/WorkSpace.exe"
        if($auth.Status -ne 'Valid' -or !$auth.TimeStamperCertificate -or $auth.SignerCertificate.Thumbprint -ne $m.windows.signer -or $m.android.signer -eq $personalSigner){throw 'Invalid Production signature'}
    }elseif($m.android.signer -ne $personalSigner){throw 'Personal APK certificate changed'}
    return $m
}