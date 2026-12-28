# Offscreen WinForms smoke. No clipboard reads, media commands, app launches or window enumeration.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$exe=Join-Path $root 'src-tauri\target\desktop-check.exe'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$metadata=Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\UnionMetadata\10.*\Windows.winmd" | Sort-Object FullName -Descending | Select-Object -First 1
& $compiler "/lib:$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\WPF" /nologo /target:winexe /codepage:65001 /platform:x64 /optimize+ '/r:System.Windows.Forms.dll,System.Drawing.dll,System.Web.Extensions.dll,System.Core.dll,System.Runtime.WindowsRuntime.dll,System.Numerics.dll,System.Numerics.Vectors.dll,System.Runtime.dll,UIAutomationClient.dll,UIAutomationTypes.dll,WindowsBase.dll' "/r:$($metadata.FullName)" "/win32icon:$root\src-tauri\icons\icon.ico" "/out:$exe" "$root\src-tauri\src\desktop_lab.cs" "$root\src-tauri\src\desktop_glass.cs" "$root\src-tauri\src\desktop_taskbar.cs"
if($LASTEXITCODE){throw 'Desktop compilation failed'}
$check=Start-Process -FilePath $exe -ArgumentList '--check' -WindowStyle Hidden -PassThru -Wait
if($check.ExitCode){throw 'Desktop badge tests failed'}
$preview=Start-Process -FilePath $exe -ArgumentList '--preview-test' -WindowStyle Hidden -PassThru
if(!$preview.WaitForExit(6000)){$preview.Kill();throw 'Preview timeout'}
if($preview.ExitCode){throw 'Preview failed'}
Write-Output 'PASS preview launcher'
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
 foreach($key in 'bar','island','home','start','switch','quick','monitor','usage','media','clipboard','preview','screens','theme','notifications'){
    if($key -notin (Invoke-DesktopProbe $key).active){throw "Open $key"}
    if($key -eq 'monitor'){Start-Sleep -Milliseconds 1650}
    if((Invoke-DesktopProbe $key).active.Count){throw "Close $key"}
    Write-Output "PASS $key"
 }
 [void](Invoke-DesktopProbe 'bar')
 [void](Invoke-DesktopProbe 'island')
 if((Invoke-DesktopProbe 'apply').active.Count -ne 2){throw 'Apply'}
 $p.StandardInput.Close()
 if(!$p.WaitForExit(3500) -or $p.ExitCode){throw 'Exit'}
 Write-Output 'PASS apply and shutdown'
}finally{
 if(!$p.HasExited){$p.Kill()}
 $p.Dispose()
}
