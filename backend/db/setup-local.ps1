# First-time setup for a local CallCoach (Windows, native PostgreSQL): creates the database and its user, and writes
# the passwords and the Gemini API key to backend/.env (git-ignored).
#
# Secrets are typed into hidden prompts: they are not printed, not put on a command line, and not stored anywhere
# except backend/.env. Run it again at any time to change one of them; other settings in backend/.env are kept.
#
# Usage, from backend/:  powershell -ExecutionPolicy Bypass -File db\setup-local.ps1

param([int]$Port = 5432)

$ErrorActionPreference = 'Stop'
$envFile = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\.env'))

function Find-Psql {
    $installed = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Directory.Parent.Name -replace '\D') } -Descending | Select-Object -First 1
    if ($installed) { return $installed.FullName }
    $onPath = Get-Command psql.exe -ErrorAction SilentlyContinue
    if ($onPath) { return $onPath.Source }
    throw 'PostgreSQL was not found. Install it from https://www.postgresql.org/download/windows/ and run this again.'
}

function Read-Secret([string]$prompt) {
    $secure = Read-Host -Prompt $prompt -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

# .env is read as a .properties file: KEY=value lines, with backslashes doubled.
[string[]]$lines = if (Test-Path $envFile) { [IO.File]::ReadAllLines($envFile) } else {
    '# Local backend settings. Git-ignored: never commit this file. All settings: .env.example'
}
function Test-Setting([string]$name) { return [bool]($script:lines -match "^\s*$name\s*=\s*\S") }
function Set-Setting([string]$name, [string]$value) {
    $line = "$name=$($value.Replace('\', '\\'))"
    $found = $false
    $script:lines = @(foreach ($old in $script:lines) {
        if ($old -match "^\s*$name\s*=") { if (-not $found) { $line; $found = $true } } else { $old }
    })
    if (-not $found) { $script:lines += $line }
}
function Save-Settings {
    # UTF-8 without a BOM, so that the first line parses cleanly.
    [IO.File]::WriteAllText($envFile, ($lines -join "`n") + "`n", (New-Object Text.UTF8Encoding $false))
}

# ---- 1. Database ----

$setUpDatabase = $true
if (Test-Setting 'DB_PASSWORD') {
    $setUpDatabase = (Read-Host 'backend/.env already has a database password. Set up the database again? (y/N)') -eq 'y'
}
if ($setUpDatabase) {
    $psql = Find-Psql
    $superPw = Read-Secret "Password of the PostgreSQL 'postgres' user (chosen when PostgreSQL was installed)"
    $appPw = Read-Secret "New password for CallCoach's own database user (12 or more characters; you won't need to type it again)"
    if ((Read-Secret 'Repeat the new password') -cne $appPw) { throw 'The passwords do not match. Nothing changed.' }
    if ($appPw.Length -lt 12) { throw 'Use at least 12 characters. Nothing changed.' }
    # Spring would read ${...} in .env as a reference to another setting.
    if ($appPw -notmatch '^[!-~]+$' -or $appPw.Contains('${')) { throw 'Use only English letters, digits and symbols, without spaces or ${. Nothing changed.' }

    # Set the psql variable from stdin (not the command line), then run the SQL file.
    # psql's \set takes a quoted literal: escape backslashes and single quotes.
    $literal = "'" + $appPw.Replace('\', '\\').Replace("'", "\'") + "'"
    $stdin = "\set app_password $literal`n\i setup-local.sql`n"

    $env:PGPASSWORD = $superPw
    Push-Location $PSScriptRoot # a relative path: the full one may hold characters that the pipe would change
    try {
        $stdin | & $psql -q -X -w -v ON_ERROR_STOP=1 -h localhost -p $Port -U postgres -d postgres | Out-Null
        if ($LASTEXITCODE -ne 0) {
            throw "The database setup failed (see the psql message above). Usual reasons: a wrong 'postgres' password, or PostgreSQL is not running on port $Port."
        }
    } finally {
        Pop-Location
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    }
    Set-Setting 'DB_URL' "jdbc:postgresql://localhost:$Port/callcoach"
    Set-Setting 'DB_USERNAME' 'callcoach'
    Set-Setting 'DB_PASSWORD' $appPw
    Save-Settings
    Write-Host "Database 'callcoach' is ready."
}

# ---- 2. Gemini API key ----

$hasKey = Test-Setting 'GEMINI_API_KEY'
Write-Host ''
Write-Host 'The interviewer needs a free Gemini API key from https://aistudio.google.com/apikey (no credit card).'
$hint = if ($hasKey) { 'press Enter to keep the current one' } else { 'press Enter to skip for now' }
$key = (Read-Secret "Gemini API key ($hint)").Trim()
if ($key) {
    if ($key -notmatch '^[!-~]+$') { throw 'That does not look like an API key. The key was not changed.' }
    Set-Setting 'GEMINI_API_KEY' $key
    Save-Settings
    $hasKey = $true
}

Write-Host ''
if ($hasKey) {
    Write-Host 'Done. Settings are in backend/.env. Restart the backend if it is running.'
} else {
    Write-Host 'Done, but without a Gemini API key interviews cannot start. Run this script again when you have one.'
}
