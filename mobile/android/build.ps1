#requires -Version 7.4
param(
 [string]$Jdk=$env:JAVA_HOME,
 [ValidateSet('Personal','Production')][string]$Profile='Personal',
 [string]$Keystore,
 [string]$Alias,
 [string]$PasswordFile,
 [string]$ExpectedSigner,
 [string]$OutputDirectory
)
$ErrorActionPreference="Stop"
if(!$Jdk){$Jdk="C:\Program Files\JetBrains\DataGrip 2026.3.0.1\jbr"}
$src=$PSScriptRoot
$repo=(Resolve-Path "$src\..\..").Path
. "$repo/tools/release-common.ps1"
$release=Get-WorkspaceVersion
if($Profile -eq 'Personal'){
 if($Keystore -or $Alias -or $PasswordFile -or $ExpectedSigner){throw 'Custom keys require the Production profile'}
 $Keystore="$repo/.phone-signing/test.p12"
 $PasswordFile="$repo/.phone-signing/test.dpapi"
 $Alias='phone'
 $ExpectedSigner=$personalSigner
 if(!$OutputDirectory){$OutputDirectory=$repo}
}else{
 if(!$Keystore -or !$PasswordFile -or !$Alias -or $ExpectedSigner -notmatch '^[0-9a-f]{64}$' -or $ExpectedSigner -eq $personalSigner){
   throw 'Production requires a dedicated keystore, alias, DPAPI password file and pinned production signer SHA-256.'
 }
 if(!$OutputDirectory){$OutputDirectory="$repo/src-tauri/target/production"}
}
if(!(Test-Path -LiteralPath $Keystore -PathType Leaf) -or !(Test-Path -LiteralPath $PasswordFile -PathType Leaf)){throw 'Signing key missing. Refusing to replace the previous signing identity.'}
$null=New-Item -ItemType Directory -Path $OutputDirectory -Force
$dest=Join-Path $OutputDirectory "PhoneLink-$($release.Version).apk"
$sdk="$repo\src-tauri\target\phone-sdk"
$b="$sdk\android-15"
$api="$sdk\android-35\android.jar"
$zxing="$sdk\zxing.jar"
function Assert-BuildStep {if($LASTEXITCODE -ne 0){throw "Build failed ($LASTEXITCODE)"}}
if((Get-FileHash $zxing).Hash -ne "8D8064C1636FDAEF7189DD9055C7D59950A8940A12F2293956446EC3C109FD82"){throw "Unexpected ZXing artifact"}
$out=Join-Path $sdk ([guid]::NewGuid().ToString())
try {
New-Item -Type Directory -Path "$out\classes","$out\dex" |Out-Null
& "$b\aapt2.exe" compile --dir "$src\res" -o "$out\res.zip"
Assert-BuildStep
& "$b\aapt2.exe" link -I $api --manifest "$src\AndroidManifest.xml" -o "$out\base.apk" "$out\res.zip"
Assert-BuildStep
$sources=Get-ChildItem -LiteralPath $src -Filter "*.java" -File | Where-Object Name -NotLike "*Test.java" | ForEach-Object FullName
& "$Jdk\bin\javac.exe" --release 8 -encoding UTF-8 -classpath "$api;$zxing" -d "$out\classes" @sources
Assert-BuildStep
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory("$out\classes","$out\classes.jar")
& "$Jdk\bin\java.exe" -cp "$b\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $api --output "$out\dex" "$out\classes.jar" $zxing
Assert-BuildStep
$zip=[IO.Compression.ZipFile]::Open("$out\base.apk","Update")
try{[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,"$out\dex\classes.dex","classes.dex")|Out-Null}finally{$zip.Dispose()}
& "$b\zipalign.exe" -p 4 "$out\base.apk" "$out\aligned.apk"
Assert-BuildStep
$secure=Get-Content -LiteralPath $PasswordFile -Raw | ForEach-Object { ConvertTo-SecureString $_.Trim() }
try{
 $env:WORKSPACE_SIGN_PASSWORD=[Net.NetworkCredential]::new("",$secure).Password
 & "$Jdk\bin\java.exe" -jar "$b\lib\apksigner.jar" sign --ks $Keystore --ks-key-alias $Alias --ks-pass env:WORKSPACE_SIGN_PASSWORD --v2-signing-enabled true --v3-signing-enabled true --out "$out\PhoneLink.apk" "$out\aligned.apk"
 Assert-BuildStep
}finally{$env:WORKSPACE_SIGN_PASSWORD=$null;$secure.Dispose()}
Assert-PhoneLinkApk "$out/PhoneLink.apk" $release.Version $release.Code $ExpectedSigner $Jdk
Copy-Item -LiteralPath "$out/PhoneLink.apk" -Destination $dest -Force
if((Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath "$out/PhoneLink.apk").Hash){throw 'APK copy mismatch'}
Write-Output "Verified $Profile APK v$($release.Version) ($($release.Code)) signer $ExpectedSigner"
Write-Output $dest

} finally {
    $tempDir=Get-Item -LiteralPath $out -ErrorAction SilentlyContinue
    if($tempDir -and $tempDir.Parent.FullName -eq (Resolve-Path $sdk).Path -and !$tempDir.LinkType -and $tempDir.Name -match "^[a-f0-9-]{36}$"){
        Remove-Item -LiteralPath $tempDir.FullName -Force -Recurse
    }
}
