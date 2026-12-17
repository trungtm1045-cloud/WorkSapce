# Windows PowerShell 5.1. Only access the selected, previously paired BLE device.
param([string]$DeviceName = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Devices.Bluetooth.BluetoothAdapter,Windows.Devices.Bluetooth,ContentType=WindowsRuntime]
$null = [Windows.Devices.Bluetooth.BluetoothLEDevice,Windows.Devices.Bluetooth,ContentType=WindowsRuntime]
$null = [Windows.Devices.Enumeration.DeviceInformation,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$null = [Windows.Devices.Bluetooth.GenericAttributeProfile.GattDeviceService,Windows.Devices.Bluetooth,ContentType=WindowsRuntime]
function Wait-PhoneLinkOperation($Operation, [Type]$ResultType) {
    $method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and
        $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    } | Select-Object -First 1
    $task = $method.MakeGenericMethod($ResultType).Invoke($null,@($Operation))
    if (!$task.Wait(12000)) { throw 'Bluetooth request timed out' }
    return ,$task.GetAwaiter().GetResult()
}
$adapter = Wait-PhoneLinkOperation ([Windows.Devices.Bluetooth.BluetoothAdapter]::GetDefaultAsync()) ([Windows.Devices.Bluetooth.BluetoothAdapter])
if (!$adapter -or !$adapter.IsLowEnergySupported -or !$adapter.IsCentralRoleSupported) {
    Write-Output 'No compatible BLE central adapter.'
    return
}
Write-Output 'BLE central supported.'
if ([string]::IsNullOrWhiteSpace($DeviceName)) { return }
$filter = [Windows.Devices.Bluetooth.BluetoothLEDevice]::GetDeviceSelectorFromPairingState($true)
$list = Wait-PhoneLinkOperation ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($filter)) ([Windows.Devices.Enumeration.DeviceInformationCollection])
$match = @($list | Where-Object { $_.Name -eq $DeviceName })
if ($match.Count -ne 1) { throw 'Need exactly one previously paired device with that name' }
$phone = Wait-PhoneLinkOperation ([Windows.Devices.Bluetooth.BluetoothLEDevice]::FromIdAsync($match[0].Id)) ([Windows.Devices.Bluetooth.BluetoothLEDevice])
if (!$phone) { throw 'Device unavailable' }
try {
    $uuid = [Guid]'7905f431-b5ce-4e99-a40f-4b1e122d00d0'
    $source = [Guid]'9fbf120d-6301-42d9-8c58-25e699a21dbd'
    $result = Wait-PhoneLinkOperation ($phone.GetGattServicesForUuidAsync($uuid,[Windows.Devices.Bluetooth.BluetoothCacheMode]::Uncached)) ([Windows.Devices.Bluetooth.GenericAttributeProfile.GattDeviceServicesResult])
    if ($result.Status -ne 'Success' -or !$result.Services.Count) { throw "ANCS unavailable ($($result.Status))" }
    foreach ($service in $result.Services) {
        try {
            $chars = Wait-PhoneLinkOperation ($service.GetCharacteristicsForUuidAsync($source)) ([Windows.Devices.Bluetooth.GenericAttributeProfile.GattCharacteristicsResult])
            [PSCustomObject]@{ ANCS=$true; Status=$chars.Status; NotificationSource=($chars.Characteristics.Count -gt 0) }
        } finally { $service.Dispose() }
    }
} finally { $phone.Dispose() }
