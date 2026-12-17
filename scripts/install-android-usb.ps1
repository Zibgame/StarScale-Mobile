param(
  [string]$ToolsRoot = "D:/Other/StarScale-Tools",
  [string]$Device,
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$sdk = Join-Path $ToolsRoot "android-tools/sdk"
$adb = Join-Path $sdk "platform-tools/adb.exe"
$buildTools = Get-ChildItem (Join-Path $sdk "build-tools") -Directory |
  Where-Object { Test-Path (Join-Path $_.FullName "apksigner.bat") } |
  Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
$apksigner = Join-Path $buildTools.FullName "apksigner.bat"
$java = Get-ChildItem (Join-Path $ToolsRoot "android-tools/jdk") -Directory |
  Where-Object { Test-Path (Join-Path $_.FullName "bin/java.exe") } | Select-Object -First 1
if (!$java -or !(Test-Path $adb)) { throw "Android SDK or JDK was not found." }

$env:JAVA_HOME = $java.FullName
$env:ANDROID_HOME = $sdk
$env:GRADLE_USER_HOME = Join-Path $ToolsRoot "gradle"
$env:Path = "$(Join-Path $java.FullName 'bin');$(Split-Path (Get-Command node).Source);$env:Path"
$online = @(& $adb devices | ForEach-Object { if ($_ -match '^(\S+)\s+device$') { $Matches[1] } })
if (!$Device -and $online.Count -eq 1) { $Device = $online[0] }
if (!$Device -or $Device -notin $online) { throw "Pass -Device with one connected and authorized Android serial." }
$android = Join-Path $root "android"
$key = Join-Path $ToolsRoot "keys/release.jks"
$passwordFile = Join-Path $ToolsRoot "keys/release-password.txt"
if (!(Test-Path -LiteralPath $key -PathType Leaf) -or !(Test-Path -LiteralPath $passwordFile -PathType Leaf)) {
  throw "The Android release key or its password file is missing."
}

if (!$SkipBuild) {
  Push-Location $root
  try {
    & npx expo prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw "Expo prebuild failed." }
    Push-Location $android
    try {
      & .\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain
      if ($LASTEXITCODE -ne 0) { throw "APK build failed." }
    } finally { Pop-Location }
  } finally { Pop-Location }
}

$unsigned = Join-Path $android "app/build/outputs/apk/release/app-release.apk"
$signed = Join-Path $android "app/build/outputs/apk/release/StarScale-usb.apk"
$env:STARSCALE_USB_APK_SECRET = (Get-Content -Raw -LiteralPath $passwordFile).Trim()
try {
  & $apksigner sign --ks $key --ks-pass env:STARSCALE_USB_APK_SECRET --out $signed $unsigned
  if ($LASTEXITCODE -ne 0) { throw "APK signing failed." }
} finally {
  Remove-Item Env:STARSCALE_USB_APK_SECRET -ErrorAction SilentlyContinue
}
& $apksigner verify $signed
if ($LASTEXITCODE -ne 0) { throw "APK signature verification failed." }

# The package manager also verifies signer identity before replacing the installed APK.
& $adb -s $Device install -r $signed
if ($LASTEXITCODE -ne 0) { throw "ADB could not update the installed app." }
& $adb -s $Device shell am start -n app.starscale.mobile/.MainActivity
if ($LASTEXITCODE -ne 0) { throw "The app did not launch." }
