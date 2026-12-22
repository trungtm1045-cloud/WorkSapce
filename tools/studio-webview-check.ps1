# Offline, disposable WebView2 profile. No app bridge and no external navigation.
param([string]$Sdk = "$env:USERPROFILE\.nuget\packages\microsoft.web.webview2\1.0.2903.40")
$ErrorActionPreference='Stop'
$lib=Join-Path $Sdk 'lib\net462'
$env:Path=(Join-Path $Sdk 'runtimes\win-x64\native')+';'+$env:Path
Add-Type -AssemblyName System.Windows.Forms
$refs=@('System.Windows.Forms','System.Drawing')
foreach($file in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'){
    $path=Join-Path $lib $file
    [void][Reflection.Assembly]::LoadFrom($path)
    $refs+=$path
}
Add-Type -ReferencedAssemblies $refs -TypeDefinition @'
using System;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
public class StudioWebProbe{
 public static string Run(string dir){
  using(var form=new Form())
  using(var w=new WebView2())
  using(var timer=new Timer()){
    string result="timeout";
    form.ShowInTaskbar=false; form.Opacity=0; form.Width=1024; form.Height=720;
    w.Dock=DockStyle.Right; w.Width=480; form.Controls.Add(w);
    timer.Interval=25000;timer.Tick+=(s,e)=>form.Close();
    form.Shown+=async (s,e)=>{
      try{
        var env=await CoreWebView2Environment.CreateAsync(null,dir,null);
        await w.EnsureCoreWebView2Async(env);
        var view=w.CoreWebView2;
        view.Settings.IsWebMessageEnabled=false;
        view.Settings.AreHostObjectsAllowed=false;
        view.Settings.AreDevToolsEnabled=false;
        view.PermissionRequested+=(o,p)=>p.State=CoreWebView2PermissionState.Deny;
        view.NewWindowRequested+=(o,p)=>p.Handled=true;
        view.NavigationStarting+=(o,p)=>{ if(p.Uri!="about:blank"&&!p.Uri.StartsWith("data:text/html")) p.Cancel=true; };
        view.NavigationCompleted+=async(o,p)=>{
          try{
            if(!p.IsSuccess){result="navigation "+p.WebErrorStatus;return;}
            string ok=await view.ExecuteScriptAsync("document.title==='studio' && typeof window.__TAURI_INTERNALS__==='undefined' && typeof window.__TAURI__==='undefined' && window.innerWidth>0");
            if(ok=="true"&&!view.Settings.IsWebMessageEnabled&&!view.Settings.AreHostObjectsAllowed)result="PASS isolated WebView2, no Tauri globals, native messages and host objects disabled";
          }catch(Exception ex){result=ex.GetType().Name;}
          finally{form.Close();}
        };
        view.NavigateToString("<title>studio</title><h1>Offline preview</h1>");
      }catch(Exception ex){result=ex.GetType().Name;form.Close();}
    };
    timer.Start();Application.Run(form);return result;
  }
 }
}
'@
$dir=Join-Path $env:TEMP ('studio-web-check-'+[guid]::NewGuid().ToString('N'))
$result=[StudioWebProbe]::Run($dir)
Write-Output $result
if(!$result.StartsWith('PASS')){exit 1}
