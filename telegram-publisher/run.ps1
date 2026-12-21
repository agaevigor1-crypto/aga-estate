$ErrorActionPreference = 'Stop'
$homeDir = Join-Path $env:LOCALAPPDATA 'AGA-Estate-Publisher'
$config = Import-Clixml (Join-Path $homeDir 'config.xml')
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($config.Token)
try {
    $env:BOT_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    $env:ADMIN_CHAT_ID = $config.AdminChatId
    $env:CHANNEL_ID = $config.ChannelId
    $sitePath = Join-Path $homeDir 'site-config.xml'
    if (Test-Path -LiteralPath $sitePath) {
        try {
            $site = Import-Clixml -LiteralPath $sitePath
            $env:PUBLISHER_SUPABASE_URL = $site.Project
            $env:PUBLISHER_SUPABASE_KEY = $site.PublicKey
            $env:PUBLISHER_SITE_EMAIL = $site.Email
            $env:PUBLISHER_SITE_PASSWORD = [System.Net.NetworkCredential]::new('', $site.Password).Password
            $env:PUBLISHER_OWNER_ID = $site.OwnerId
        } catch {
            Remove-Item Env:PUBLISHER_OWNER_ID -ErrorAction SilentlyContinue
            Write-Warning 'Website publishing disabled. Check site-config.xml.'
        }
    }
    $env:PUBLISHER_DB = Join-Path $homeDir 'data/publisher.sqlite'
    $env:PUBLISHER_CATALOG_SCAN = '1'
    $env:PUBLISHER_READY_FILE = Join-Path $homeDir 'publisher-ready.json'
    $node = (Get-Command node.exe -ErrorAction Stop).Source
    $log = Join-Path $homeDir 'publisher.log'
    $errorLog = Join-Path $homeDir 'publisher.error.log'
    foreach ($file in @($log,$errorLog)) {
        if ((Test-Path -LiteralPath $file) -and (Get-Item -LiteralPath $file).Length -gt 2MB) {
            Move-Item -LiteralPath $file -Destination ($file + '.previous') -Force
        }
    }
    $outputStream = [IO.FileStream]::new($log,[IO.FileMode]::Append,[IO.FileAccess]::Write,[IO.FileShare]::ReadWrite,1)
    $errorStream = [IO.FileStream]::new($errorLog,[IO.FileMode]::Append,[IO.FileAccess]::Write,[IO.FileShare]::ReadWrite,1)
    try {
        $info = [Diagnostics.ProcessStartInfo]::new()
        $info.FileName = $node
        $info.Arguments = '"' + (Join-Path $PSScriptRoot 'src/service.mjs') + '"'
        $info.UseShellExecute = $false
        $info.CreateNoWindow = $true
        $info.RedirectStandardOutput = $true
        $info.RedirectStandardError = $true
        $process = [Diagnostics.Process]::new()
        $process.StartInfo = $info
        if (-not $process.Start()) { throw 'Could not start Node.js.' }
        $outputCopy = $process.StandardOutput.BaseStream.CopyToAsync($outputStream)
        $errorCopy = $process.StandardError.BaseStream.CopyToAsync($errorStream)
        $process.WaitForExit()
        $outputCopy.GetAwaiter().GetResult()
        $errorCopy.GetAwaiter().GetResult()
        $code = $process.ExitCode
        $process.Dispose()
    } finally {
        $outputStream.Dispose()
        $errorStream.Dispose()
    }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    Remove-Item Env:PUBLISHER_SITE_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:BOT_TOKEN -ErrorAction SilentlyContinue
}
exit $code
