# Google Play closed beta: signed AAB, ALL 220 CARDS UNLOCKED.
# Run on your Windows PC from the repository root:
# powershell -ExecutionPolicy Bypass -File ".\android-release\build-play-test.ps1"
# This never edits the repository's production card-lock logic.
param(
    [int]$VersionCode = 0,
    [string]$KeystorePath = "",
    [string]$KeyAlias = "heart-upload"
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$jdk21 = Join-Path $env:USERPROFILE '.jdks\jbr-21.0.11'
if (Test-Path (Join-Path $jdk21 'bin\java.exe')) {
    $env:JAVA_HOME = $jdk21
    $env:PATH = (Join-Path $jdk21 'bin') + ';' + $env:PATH
}
if (!$env:JAVA_HOME -or !(Test-Path (Join-Path $env:JAVA_HOME 'bin\keytool.exe'))) {
    throw 'JDK 21 not found. Install/configure JDK 21 before building.'
}
$keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
$jarsigner = Join-Path $env:JAVA_HOME 'bin\jarsigner.exe'
if (!(Test-Path $jarsigner)) { throw 'jarsigner.exe not found in JAVA_HOME.' }

if ($VersionCode -lt 1) {
    $answer = Read-Host 'VersionCode for Google Play (must be HIGHER than your last uploaded versionCode)'
    $parsed = 0
    if (![int]::TryParse($answer,[ref]$parsed) -or $parsed -lt 1) {
        throw 'VersionCode must be a positive integer.'
    }
    $VersionCode = $parsed
}
if (!$KeystorePath) {
    $KeystorePath = Join-Path $env:USERPROFILE '.heart-collection\signing\heart-upload.jks'
}
$KeystorePath = [System.IO.Path]::GetFullPath($KeystorePath)
if (!(Test-Path $KeystorePath)) { throw 'Existing Play upload keystore required. Locate and reuse the original key; never generate a replacement for this release.' }
$root = (Resolve-Path '..').Path
$config = Get-Content 'capacitor.config.json' -Raw -Encoding UTF8 | ConvertFrom-Json
if ($config.appId -ne 'com.miaslifestyle.heartcollection') {
    throw "Unexpected package name: $($config.appId). STOP: check your existing Play Console app."
}

Write-Host ''
Write-Host 'THE HEART COLLECTION - CLOSED GOOGLE PLAY BETA' -ForegroundColor Magenta
Write-Host 'Both decks, all 220 cards, all 14 languages will be unlocked in THIS BUILD ONLY.' -ForegroundColor Yellow
Write-Host 'Do NOT promote this AAB to production. It contains all premium cards in a test-enabled app.' -ForegroundColor Yellow
Write-Host "Package: $($config.appId) | VersionCode: $VersionCode"

if (!(Test-Path 'node_modules')) {
    & npm.cmd install
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed' }
}
if (!(Test-Path 'android\gradlew.bat')) {
    & npm.cmd run prepare:web
    if ($LASTEXITCODE -ne 0) { throw 'prepare:web failed' }
    & npx.cmd cap add android
    if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android setup failed' }
}
& npm.cmd run android:sync
if ($LASTEXITCODE -ne 0) { throw 'Capacitor sync failed' }

# Preparation always generates unlocked assets in this dedicated beta checkout.
$public = Join-Path $PSScriptRoot 'android\app\src\main\assets\public'
$web = Join-Path $PSScriptRoot 'www'
foreach ($file in Get-ChildItem -LiteralPath $web -File) {
    $nativeFile = Join-Path $public $file.Name
    if (!(Test-Path $nativeFile) -or (Get-FileHash $nativeFile).Hash -ne (Get-FileHash $file.FullName).Hash) {
        throw "Stale/missing native asset: $($file.Name)"
    }
}
$js = Get-Content (Join-Path $public 'prototype.js') -Raw -Encoding UTF8
$html = Get-Content (Join-Path $public 'index.html') -Raw -Encoding UTF8
if (!$js.Contains('function isFree(c){return !!c;}') -or $js.Contains('function isFree(c){return !!c&&freeIds.has(Number(c.id));}') -or !$html.Contains('closed-beta-banner')) {
    throw 'Closed beta unlock verification failed. Refusing to build.'
}
Write-Host 'Verified: native assets match the unlocked closed beta.' -ForegroundColor Green

# Capacitor 8 requires compileSdkVersion and targetSdkVersion 36.
$vars = Join-Path $PSScriptRoot 'android\variables.gradle'
if (!(Test-Path $vars)) { throw 'Missing android/variables.gradle' }
$values = Get-Content $vars -Raw -Encoding UTF8
foreach ($name in @('compileSdkVersion','targetSdkVersion')) {
    $m = [regex]::Match($values, '(?m)^\s*' + $name + '\s*=\s*(\d+)')
    if (!$m.Success -or [int]$m.Groups[1].Value -lt 36) {
        throw "$name must be 36 (Capacitor 8 / Google Play 2026). Update your Android project."
    }
}

# Choose a unique, increasing Google Play versionCode.
$gradle = Join-Path $PSScriptRoot 'android\app\build.gradle'
if (!(Test-Path $gradle)) { throw 'Expected Android Gradle Groovy build file not found.' }
$content = Get-Content $gradle -Raw -Encoding UTF8
$pattern = '(?m)^(\s*versionCode\s*(?:=\s*)?)\d+'
if (![regex]::IsMatch($content,$pattern)) {
    # Earlier failed builds may already have removed versionCode from this local file.
    # Restore it immediately before versionName inside defaultConfig.
    $namePattern = '(?m)^(\s*)(versionName\s+["\x27])'
    $nameMatches = [regex]::Matches($content,$namePattern)
    if ($nameMatches.Count -ne 1) { throw 'Cannot locate a unique versionName to restore versionCode in Android app/build.gradle' }
    $insert = '${1}versionCode ' + $VersionCode + "`r`n" + '${1}${2}'
    $content = ([regex]::new($namePattern)).Replace($content,$insert,1)
}
# Use an unambiguous captured-group replacement. '1' + $VersionCode was interpreted
# as a literal or a higher-numbered regex group and removed the entire line.
$replacement = '${1}' + $VersionCode
$content = ([regex]::new($pattern)).Replace($content,$replacement,1)
$versionMatches = [regex]::Matches($content, '(?m)^\s*versionCode\s*(?:=\s*)?(\d+)')
if ($versionMatches.Count -ne 1 -or [int]$versionMatches[0].Groups[1].Value -ne $VersionCode) {
    throw "Could not verify versionCode $VersionCode in Android app/build.gradle after patching."
}
[System.IO.File]::WriteAllText($gradle,$content,(New-Object System.Text.UTF8Encoding($false)))

# Gradle produces an unsigned release AAB by default; sign it using the user's
# private upload key, which is stored OUTSIDE the GitHub repository.
Push-Location 'android'
try {
    & .\gradlew.bat --no-daemon bundleRelease
    if ($LASTEXITCODE -ne 0) { throw 'Gradle bundleRelease failed' }
} finally { Pop-Location }
$unsigned = Join-Path $PSScriptRoot 'android\app\build\outputs\bundle\release\app-release.aab'
if (!(Test-Path $unsigned)) { throw "No AAB created at $unsigned" }

$secret = Read-Host 'Your upload key password (store it somewhere SAFE; do not share it in chat)' -AsSecureString
$password = [System.Net.NetworkCredential]::new('', $secret).Password
if ($password.Length -lt 6) { throw 'Password must have at least 6 characters.' }
$env:HEART_SIGNING_PW = $password
$password = $null
try {
    $target = Join-Path $PSScriptRoot "The-Heart-Collection-CLOSED-BETA-UNLOCKED-v$VersionCode.aab"
    if (Test-Path $target) { throw "File already exists: $target. Use a new versionCode." }
    & $jarsigner -keystore $KeystorePath '-storepass:env' HEART_SIGNING_PW '-keypass:env' HEART_SIGNING_PW -signedjar $target $unsigned $KeyAlias
    if ($LASTEXITCODE -ne 0) { throw 'AAB signing failed; check password, alias and keystore.' }
    $verification = (& $jarsigner '-J-Duser.language=en' -verify $target 2>&1 | Out-String)
    if ($LASTEXITCODE -ne 0 -or $verification -notmatch 'jar verified') { throw "Signed AAB verification failed: $verification" }
    # Inspect the signed AAB itself, not only the build directory.
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead($target)
    try {
        foreach ($file in Get-ChildItem -LiteralPath $web -File) {
            $entry = $archive.GetEntry("base/assets/public/$($file.Name)")
            if (!$entry) { throw "Signed AAB missing $($file.Name)" }
            $stream = $entry.Open()
            $sha256 = [System.Security.Cryptography.SHA256]::Create()
            try {
                $actual = [BitConverter]::ToString($sha256.ComputeHash($stream)).Replace('-','')
            } finally { $stream.Dispose(); $sha256.Dispose() }
            if ($actual -ne (Get-FileHash $file.FullName).Hash) { throw "Signed AAB contains stale asset $($file.Name)" }
        }
    } catch { $archive.Dispose(); Remove-Item -LiteralPath $target -ErrorAction SilentlyContinue; throw }
    finally { $archive.Dispose() }
    Write-Host 'Verified: signed AAB contains the unlocked assets and all 14 language packs.' -ForegroundColor Green

} finally {
    Remove-Item Env:HEART_SIGNING_PW -ErrorAction SilentlyContinue
    $password = $null
    $secret = $null
}
Write-Host ''
Write-Host "SIGNED CLOSED-BETA AAB READY: $target" -ForegroundColor Green
Write-Host 'Upload ONLY to Play Console > Testing > Closed testing (existing tester track). Never use this test AAB for production.' -ForegroundColor Yellow
