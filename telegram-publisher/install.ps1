param([switch]$Configure, [switch]$Start)
$ErrorActionPreference = 'Stop'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'manifest.json') -Raw -Encoding utf8 | ConvertFrom-Json
foreach ($file in $manifest.files) {
    $path = Join-Path $PSScriptRoot $file.path
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $file.sha256) {
        throw "Checksum mismatch: $($file.path)"
    }
}
$homeDir = Join-Path $env:LOCALAPPDATA 'AGA-Estate-Publisher'
$target = Join-Path $homeDir ('app-' + $manifest.version)
New-Item -ItemType Directory -Path $homeDir -Force | Out-Null
if ($Configure) {
    $token = Read-Host 'Telegram bot token' -AsSecureString
    $admin = Read-Host 'Admin Telegram user ID'
    $channel = Read-Host 'Channel ID or @username'
    if ($admin -notmatch '^\d+$' -or -not $channel) { throw 'Invalid admin or channel.' }
    [pscustomobject]@{Token=$token;AdminChatId=$admin;ChannelId=$channel} |
        Export-Clixml -LiteralPath (Join-Path $homeDir 'config.xml')
}
if ($Start -and -not (Test-Path -LiteralPath (Join-Path $homeDir 'config.xml'))) {
    throw 'Configuration missing. Run install.ps1 -Configure locally first.'
}
if ($Start) {
    $node = Get-Command node.exe -ErrorAction Stop
    $major = [int]((& $node.Source -p "process.versions.node.split('.')[0]"))
    if ($major -lt 24) { throw 'Node.js 24 or newer is required.' }
    if (Get-ScheduledTask -TaskName 'AGA Estate Telegram Publisher' -ErrorAction SilentlyContinue) {
        throw 'A task with this name already exists. Check it before replacing it.'
    }
}
if ([IO.Path]::GetFullPath($PSScriptRoot) -ne [IO.Path]::GetFullPath($target)) {
    New-Item -ItemType Directory -Path $target -Force | Out-Null
    foreach ($file in $manifest.files) {
        $destination = Join-Path $target $file.path
        New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file.path) -Destination $destination -Force
    }
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'manifest.json') -Destination $target -Force
}
if ($Start) {
    $taskName = 'AGA Estate Telegram Publisher'
    $script = Join-Path $target 'run.ps1'
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $script + '"')
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User ([Security.Principal.WindowsIdentity]::GetCurrent().Name)
    $principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings | Out-Null
    Start-ScheduledTask -TaskName $taskName
    Write-Output 'Task started. Check publisher.log for the Telegram connection status.'
} else {
    Write-Output "Files staged at $target. The bot has not been started."
}
