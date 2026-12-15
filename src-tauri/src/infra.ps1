$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$action=$env:WS_INFRA_ACTION
$key=$env:WS_INFRA_KEY
function Send-Rows($rows) {
    ConvertTo-Json -InputObject @($rows) -Depth 3 -Compress
}
try {
    if ($env:WS_INFRA_KIND -eq 'services') {
        $services=Get-Service
        if ($action -eq 'list') {
            Send-Rows @(foreach ($s in $services) {
                [ordered]@{id=$s.Name;name=$s.DisplayName;state=$s.Status.ToString();detail=($s.Name+' · '+$s.StartType);canStop=$s.CanStop;disabled=($s.StartType -eq 'Disabled')}
            })
            exit 0
        }
        $s=$services | Where-Object Name -CEQ $key | Select-Object -First 1
        if (!$s) {throw 'Dịch vụ không còn tồn tại.'}
        if ($action -eq 'logs') {
            $events=Get-WinEvent -FilterHashtable @{LogName='System';ProviderName='Service Control Manager'} -MaxEvents 1500 -ErrorAction Stop
            $events | Where-Object {
                $_.Properties.Count -gt 0 -and $_.Properties[0].Value -in @($s.DisplayName,$s.Name)
            } | Select-Object -First 100 | ForEach-Object {
                '{0:yyyy-MM-dd HH:mm:ss}  [{1}]  {2}' -f $_.TimeCreated,$_.Id,$_.Message
            }
            exit 0
        }
        if ($action -in @('stop','restart')) {
            if (!$s.CanStop -or @($s.DependentServices | Where-Object Status -ne 'Stopped').Count) {
                throw 'Không thể dừng dịch vụ này hoặc đang có dịch vụ phụ thuộc.'
            }
            if ($action -eq 'restart' -and $s.StartType -eq 'Disabled') {throw 'Dịch vụ bị vô hiệu hóa.'}
            $s.Stop()
            $s.WaitForStatus('Stopped',[TimeSpan]::FromSeconds(10))
        }
        if ($action -in @('start','restart')) {
            $s.Start()
            $s.WaitForStatus('Running',[TimeSpan]::FromSeconds(10))
        }
    } else {
        $dll="$env:windir\System32\inetsrv\Microsoft.Web.Administration.dll"
        if (!(Test-Path -LiteralPath $dll)) {throw 'Chưa cài IIS Management API.'}
        Add-Type -Path $dll
        $mgr=New-Object Microsoft.Web.Administration.ServerManager
        # Explicit getters propagate IIS access errors instead of silently returning null.
        $sites=$mgr.get_Sites()
        if ($action -eq 'list') {
            Send-Rows @(foreach ($site in $sites) {
                $bindings=@($site.Bindings | ForEach-Object {$_.Protocol+' '+$_.BindingInformation})
                [ordered]@{id=($site.Id.ToString()+'|'+$site.Name);name=$site.Name;state=$site.get_State().ToString();detail=($bindings -join ', ')+' · '+$site.Applications['/'].ApplicationPoolName}
            })
            exit 0
        }
        $site=$sites | Where-Object {($_.Id.ToString()+'|'+$_.Name) -ceq $key} | Select-Object -First 1
        if (!$site) {throw 'Website không còn tồn tại.'}
        if ($action -eq 'logs') {
            if (!$site.LogFile.Enabled) {throw 'Site chưa bật ghi log.'}
            $dir=Join-Path ([Environment]::ExpandEnvironmentVariables($site.LogFile.Directory)) ('W3SVC'+$site.Id)
            if (![IO.Path]::IsPathRooted($dir) -or $dir.StartsWith('\\')) {throw 'Chỉ đọc log IIS cục bộ.'}
            $file=Get-ChildItem -LiteralPath $dir -Filter '*.log' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
            if ($file) {Get-Content -LiteralPath $file.FullName -Encoding UTF8 -Tail 200}
            exit 0
        }
        if ($action -in @('stop','restart')) {
            $null=$site.Stop()
            for($i=0;$i -lt 40 -and $site.State -ne 'Stopped';$i++){Start-Sleep -Milliseconds 200}
            if ($site.State -ne 'Stopped') {throw 'IIS chưa dừng xong.'}
        }
        if ($action -in @('start','restart')) {$null=$site.Start()}
    }
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
} finally {
    if ($mgr) {$mgr.Dispose()}
}
