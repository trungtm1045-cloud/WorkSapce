$ErrorActionPreference='Stop'
[Console]::InputEncoding=[Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
try {
    $p=ConvertFrom-Json -InputObject ([Console]::ReadLine())
    $cfg=New-Object System.Data.SqlClient.SqlConnectionStringBuilder
    $cfg['Data Source']=$p.host
    $cfg['Initial Catalog']=$p.database
    $cfg['Integrated Security']=[bool]$p.windows
    $cfg['Connect Timeout']=6
    $cfg['Pooling']=$false
    $cfg['Application Name']='WorkSpace'
    $cfg['Encrypt']=$p.ssl -ne 'disable'
    $cfg['TrustServerCertificate']=$p.ssl -eq 'trust'
    if(!$p.windows){
        $cfg['User ID']=$p.user
        $cfg['Password']=$p.password
    }
    $cn=New-Object System.Data.SqlClient.SqlConnection
    $cn.ConnectionString=$cfg.ConnectionString
    $cn.Open()
    $query=$cn.CreateCommand()
    $query.CommandText='SELECT @@SPID'
    $query.CommandTimeout=4
    $sid=$query.ExecuteScalar()
    [Console]::WriteLine("OK SQL Server $($cn.ServerVersion) · SPID $sid")
    [Console]::Out.Flush()
    $query.CommandTimeout=30
    while($null -ne ($line=[Console]::ReadLine())){
        $reader=$null
        try {
            $job=ConvertFrom-Json -InputObject $line
            if($job.plan){
                $query.CommandText='SET SHOWPLAN_XML ON'
                $null=$query.ExecuteNonQuery()
            }
            $query.CommandText=$job.sql
            if($job.edit){
                $tx=$cn.BeginTransaction()
                $query.Transaction=$tx
                try {
                    if($query.ExecuteNonQuery() -ne 1){throw 'Update conflict. Rolled back.'}
                    $tx.Commit()
                } catch {$tx.Rollback();throw}
                [Console]::WriteLine('{"affected":1}')
                [Console]::Out.Flush()
                continue
            }
            if($job.flag){
                $pending=$query.ExecuteReaderAsync()
                while(!$pending.IsCompleted){
                    if([IO.File]::Exists($job.flag)){$query.Cancel();break}
                    [Threading.Thread]::Sleep(80)
                }
                $reader=$pending.GetAwaiter().GetResult()
            } else {$reader=$query.ExecuteReader()}
            $sets=New-Object Collections.ArrayList
            $budget=4000000
            do {
                if(!$reader.FieldCount){continue}
                $cols=@(for($i=0;$i -lt $reader.FieldCount;$i++){$reader.GetName($i)})
                $rows=New-Object Collections.ArrayList
                $cut=$false
                while($reader.Read()){
                    if($job.flag -and [IO.File]::Exists($job.flag)){$query.Cancel();throw "Query cancelled"}
                    if($rows.Count -ge $job.limit -or $budget -le 0){$cut=$true;break}
                    $row=New-Object 'object[]' $reader.FieldCount
                    for($i=0;$i -lt $reader.FieldCount;$i++){
                        if($reader.IsDBNull($i)){continue}
                        $v=$reader.GetValue($i)
                        if($v -is [byte[]]){$v=[Convert]::ToBase64String($v)}
                        elseif($v -is [datetime] -or $v -is [datetimeoffset]){$v=$v.ToString('o')}
                        else{$v=[string]$v}
                        if($v.Length -gt 65536){$v=$v.Substring(0,65536)+'…';$cut=$true}
                        $budget-=$v.Length+8
                        $row[$i]=$v
                    }
                    $null=$rows.Add($row)
                }
                $null=$sets.Add(@{columns=$cols;rows=$rows;cut=$cut})
            }while($reader.NextResult())
            $answer=@{sets=$sets;affected=$reader.RecordsAffected}
        } catch {
            $answer=@{error=$_.Exception.GetBaseException().Message}
        } finally {
            if($reader){$reader.Dispose()}
        }
        [Console]::WriteLine((ConvertTo-Json -InputObject $answer -Depth 8 -Compress))
        [Console]::Out.Flush()
    }
} catch {
    $err=$_.Exception.GetBaseException()
    [Console]::WriteLine("ERROR $($err.Number) $($err.HResult)")
} finally {
    if($cn){$cn.Dispose()}
}
