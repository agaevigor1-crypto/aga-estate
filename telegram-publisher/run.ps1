$ErrorActionPreference = 'Stop'
$homeDir = Join-Path $env:LOCALAPPDATA 'AGA-Estate-Publisher'
$config = Import-Clixml (Join-Path $homeDir 'config.xml')
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($config.Token)
try {
    $env:BOT_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    $env:ADMIN_CHAT_ID = $config.AdminChatId
    $env:CHANNEL_ID = $config.ChannelId
    $env:PUBLISHER_DB = Join-Path $homeDir 'data/publisher.sqlite'
    $node = (Get-Command node.exe -ErrorAction Stop).Source
    $log = Join-Path $homeDir 'publisher.log'
    if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 2MB) {
        Move-Item -LiteralPath $log -Destination (Join-Path $homeDir 'publisher.previous.log') -Force
    }
    $ErrorActionPreference = 'Continue'
    & $node (Join-Path $PSScriptRoot 'src/service.mjs') >> $log 2>&1
    $code = $LASTEXITCODE
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    Remove-Item Env:BOT_TOKEN -ErrorAction SilentlyContinue
}
exit $code
