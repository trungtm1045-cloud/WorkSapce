# Offscreen WinForms smoke. No clipboard reads, media commands, app launches or window enumeration.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$exe=Join-Path $root 'src-tauri\target\desktop-check.exe'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$metadata=Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\UnionMetadata\10.*\Windows.winmd" | Sort-Object FullName -Descending | Select-Object -First 1
& $compiler "/lib:$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\WPF" /nologo /target:winexe /codepage:65001 /platform:x64 /optimize+ '/r:Microsoft.CSharp.dll,System.Windows.Forms.dll,System.Drawing.dll,System.Web.Extensions.dll,System.Core.dll,System.Runtime.WindowsRuntime.dll,System.Numerics.dll,System.Numerics.Vectors.dll,System.Runtime.dll,UIAutomationClient.dll,UIAutomationTypes.dll,WindowsBase.dll' "/r:$($metadata.FullName)" "/win32icon:$root\src-tauri\icons\icon.ico" "/out:$exe" "$root\src-tauri\src\desktop_lab.cs" "$root\src-tauri\src\desktop_glass.cs" "$root\src-tauri\src\desktop_taskbar.cs" "$root\src-tauri\src\desktop_dock.cs" "$root\src-tauri\src\desktop_panels.cs" "$root\src-tauri\src\desktop_devices.cs"
if($LASTEXITCODE){throw 'Desktop compilation failed'}
$check=Start-Process -FilePath $exe -ArgumentList '--check' -WindowStyle Hidden -PassThru -Wait
if($check.ExitCode){throw 'Desktop badge tests failed'}
$preview=Start-Process -FilePath $exe -ArgumentList '--preview-test' -WindowStyle Hidden -PassThru
if(!$preview.WaitForExit(6000)){$preview.Kill();throw 'Preview timeout'}
if($preview.ExitCode){throw 'Preview failed'}
Write-Output 'PASS preview launcher'
$guard=New-Object Diagnostics.Process
$guard.StartInfo.FileName=$exe
$guard.StartInfo.Arguments='--restore-bar 0 0'
$guard.StartInfo.UseShellExecute=$false
$guard.StartInfo.CreateNoWindow=$true
$guard.StartInfo.RedirectStandardInput=$true
$guard.StartInfo.RedirectStandardOutput=$true
try {
 [void]$guard.Start()
 $ready=$guard.StandardOutput.ReadLineAsync()
 if(!$ready.Wait(4000) -or $ready.Result -ne 'ready'){throw 'guard not ready'}
 $guard.StandardInput.Close()
 if(!$guard.WaitForExit(3500) -or $guard.ExitCode){throw 'guard exit'}
 Write-Output 'PASS shared guard handshake and EOF (no real taskbars)'
} finally {
 if(!$guard.HasExited){$guard.Kill()}
 $guard.Dispose()
}
$p=New-Object Diagnostics.Process
$p.StartInfo.FileName=$exe
$p.StartInfo.Arguments='--smoke'
$p.StartInfo.UseShellExecute=$false
$p.StartInfo.CreateNoWindow=$true
$p.StartInfo.RedirectStandardInput=$true
$p.StartInfo.RedirectStandardOutput=$true
function Invoke-DesktopProbe([string]$action){
 $p.StandardInput.WriteLine((@{action=$action;config=@{lang='vi';theme='dark';screen=-1;edge='bottom';five=80;week=42}}|ConvertTo-Json -Compress))
 $r=$p.StandardOutput.ReadLineAsync()
 if(!$r.Wait(7000) -or !$r.Result){throw "Timeout $action"}
 $info=$r.Result|ConvertFrom-Json
 if($info.error){throw "$action $($info.error)"}
 return $info
}
try{
 [void]$p.Start()
 foreach($key in 'bar','settings'){
    if($key -notin (Invoke-DesktopProbe $key).active){throw "Open $key"}
    if($key -eq 'monitor'){Start-Sleep -Milliseconds 1650}
    if((Invoke-DesktopProbe $key).active.Count){throw "Close $key"}
    Write-Output "PASS $key"
 }
 [void](Invoke-DesktopProbe 'bar')
 if((Invoke-DesktopProbe 'status').active.Count -ne 1){throw 'status'}
 $p.StandardInput.Close()
 if(!$p.WaitForExit(3500) -or $p.ExitCode){throw 'Exit'}
 Write-Output 'PASS apply and shutdown'
}finally{
 if(!$p.HasExited){$p.Kill()}
 $p.Dispose()
}
