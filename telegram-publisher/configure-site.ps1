# Save the website moderator login for the current Windows user only.
$ErrorActionPreference = 'Stop'
$homeDir = Join-Path $env:LOCALAPPDATA 'AGA-Estate-Publisher'
$config = Import-Clixml -LiteralPath (Join-Path $homeDir 'config.xml')
$owner = [string]$config.AdminChatId
if ($owner -notmatch '^[1-9][0-9]*$') { throw 'Проверьте ADMIN_CHAT_ID в настройках бота.' }
Write-Host "Telegram ID администратора бота — $owner"
if ((Read-Host 'Если это ваш личный Telegram ID, введите его для привязки') -cne $owner) {
    throw 'ID не совпадает. Доступ к сайту выключен.'
}

$project = $env:NEXT_PUBLIC_SUPABASE_URL
$key = $env:NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!$project -or !$key) {
    $envPath = Read-Host 'Путь к файлу site\.env.local или Enter для ручного ввода настроек Supabase'
    if ($envPath) {
        foreach ($line in Get-Content -LiteralPath ($envPath.Trim('"')) -Encoding utf8) {
            if ($line -match '^\s*NEXT_PUBLIC_SUPABASE_URL\s*=\s*(.+)$') {
                $project = $Matches[1].Trim().Trim('"').Trim("'")
            }
            if ($line -match '^\s*NEXT_PUBLIC_SUPABASE_ANON_KEY\s*=\s*(.+)$') {
                $key = $Matches[1].Trim().Trim('"').Trim("'")
            }
        }
    }
}
if (!$project) { $project = Read-Host 'URL проекта Supabase сайта A.G.A Estate' }
if (!$key) { $key = Read-Host 'Публичный ключ anon или sb_publishable_ проекта' }
$project = $project.Trim().TrimEnd('/')
if ($project -cnotmatch '^https://[a-z0-9-]+\.supabase\.co$') { throw 'Проверьте URL проекта.' }
Write-Host "Проверьте проект сайта перед входом — $project"
$email = Read-Host 'Электронная почта модератора сайта'
$password = Read-Host 'Пароль модератора сайта' -AsSecureString
$site = [pscustomobject]@{OwnerId=$owner; Project=$project; PublicKey=$key.Trim(); Email=$email; Password=$password}
try {
    $env:PUBLISHER_SUPABASE_URL = $site.Project
    $env:PUBLISHER_SUPABASE_KEY = $site.PublicKey
    $env:PUBLISHER_SITE_EMAIL = $site.Email
    $env:PUBLISHER_SITE_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
    & node.exe (Join-Path $PSScriptRoot 'src/check-site.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'Не удалось проверить доступ к сайту. Настройки не сохранены.' }
    $site | Export-Clixml -LiteralPath (Join-Path $homeDir 'site-config.xml')
} finally {
    Remove-Item Env:PUBLISHER_SITE_PASSWORD -ErrorAction SilentlyContinue
}
Write-Host 'Доступ подтверждён. Настройки вступят в силу при следующем запуске бота.'
