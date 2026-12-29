# Windows / PowerShell 7. Uses only the installed Android SDK and Java.
[CmdletBinding()]
param(
    [switch]$CreateKey,
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Jdk = $env:JAVA_HOME
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (!$IsWindows) { throw 'This build script uses Windows DPAPI for local signing.' }
if (!$Sdk -or !$Jdk) { throw 'Set ANDROID_HOME and JAVA_HOME or supply -Sdk and -Jdk.' }
$here = (Get-Item -LiteralPath $PSScriptRoot).FullName
$root = Split-Path -Parent $here
$game = Join-Path $root 'game'
$source = "$game/dist/client/underbough.bin"
$out = "$root/outputs/Underbough-Offline.apk"
$bt = "$Sdk/build-tools/36.1.0"
$platform = "$Sdk/platforms/android-36/android.jar"
$private = "$here/private"
$keystore = "$private/underbough.p12"
$protected = "$private/underbough.dpapi"
$work = Join-Path $here ('build/' + [guid]::NewGuid().ToString('N'))

function Invoke-SdkTool {
    $Program = $args[0]
    $toolArgs = $args[1..($args.Count - 1)]
    & $Program @toolArgs
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
if (!(Test-Path -LiteralPath $source -PathType Leaf)) {
    throw "Run python -B `"$game/build-multi.py`" --sites to prepare the Blood game file."
}
# Reject an obsolete embedded game before accessing a signing identity.
$bundleHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
$wasm = [Convert]::ToBase64String([IO.File]::ReadAllBytes("$game/src/underbough.wasm"))
$page = [IO.File]::ReadAllText($source)
if (!$page.Contains("const UNDERBOUGH_WASM='$wasm';") -or !$page.Contains('blood-webgl2')) {
    throw 'Rebuild the Blood client with build-multi.py --sites before packaging.'
}
$page = $wasm = $null
foreach ($tool in @($platform, "$bt/aapt2.exe", "$bt/zipalign.exe", "$bt/lib/d8.jar",
                   "$bt/lib/apksigner.jar", "$Jdk/bin/java.exe", "$Jdk/bin/javac.exe", "$Jdk/bin/keytool.exe")) {
    if (!(Test-Path -LiteralPath $tool -PathType Leaf)) { throw "Missing $tool" }
}
foreach ($directory in @("$here/build",$private,"$root/outputs")) {
    if (!(Test-Path -LiteralPath $directory)) { [void][IO.Directory]::CreateDirectory($directory) }
    if ((Get-Item -LiteralPath $directory).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Unexpected reparse point at $directory"
    }
}
foreach ($part in @('assets','classes','dex','gen')) {
    [void][IO.Directory]::CreateDirectory("$work/$part")
}
$java = "$Jdk/bin/java.exe"
$env:UB_LOCAL_SIGN = $null
try {
    Copy-Item -LiteralPath $source -Destination "$work/assets/underbough.bin"
    Invoke-SdkTool "$bt/aapt2.exe" compile --dir "$here/res" -o "$work/resources.zip"
    Invoke-SdkTool "$bt/aapt2.exe" link -I $platform --manifest "$here/AndroidManifest.xml" -A "$work/assets" --java "$work/gen" -0 bin -o "$work/raw.apk" "$work/resources.zip"
    $javaFiles = Get-ChildItem -LiteralPath "$here/src","$work/gen" -Filter '*.java' -Recurse -File | Select-Object -ExpandProperty FullName
    Invoke-SdkTool "$Jdk/bin/javac.exe" -encoding UTF-8 --release 8 -classpath $platform -d "$work/classes" @javaFiles
    [IO.Compression.ZipFile]::CreateFromDirectory("$work/classes", "$work/classes.jar")
    Invoke-SdkTool $java -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $platform --output "$work/dex" "$work/classes.jar"
    $zip = [IO.Compression.ZipFile]::Open("$work/raw.apk", [IO.Compression.ZipArchiveMode]::Update)
    try {
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$work/dex/classes.dex", "classes.dex", [IO.Compression.CompressionLevel]::NoCompression)
    } finally { $zip.Dispose() }
    Invoke-SdkTool "$bt/zipalign.exe" -f -P 16 4 "$work/raw.apk" "$work/aligned.apk"

    if ($CreateKey) {
        if ((Test-Path -LiteralPath $keystore) -or (Test-Path -LiteralPath $out)) {
            throw 'A signing identity or release already exists. Rebuild without -CreateKey.'
        }
        # Keep the key and its sealed password under the ignored private directory.
        # Only the Windows user who created this file can unlock its random password.
        if (!(Test-Path -LiteralPath $protected)) {
            $secret = [byte[]]::new(36)
            [Security.Cryptography.RandomNumberGenerator]::Fill($secret)
            $sealed = [Security.Cryptography.ProtectedData]::Protect($secret,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
            [IO.File]::WriteAllBytes($protected, $sealed)
            [Array]::Clear($secret,0,$secret.Length)
        }
    } elseif (!(Test-Path -LiteralPath $keystore) -or !(Test-Path -LiteralPath $protected)) {
        throw 'First build? Use -CreateKey. For updates, restore your existing signing directory.'
    }
    $secret = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($protected),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
    $env:UB_LOCAL_SIGN = [Convert]::ToBase64String($secret)
    [Array]::Clear($secret,0,$secret.Length)
    if ($CreateKey) {
        Invoke-SdkTool "$Jdk/bin/keytool.exe" -genkeypair -storetype PKCS12 -keystore $keystore -alias underbough -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=Underbough Offline' '-storepass:env' UB_LOCAL_SIGN '-keypass:env' UB_LOCAL_SIGN -noprompt
    }
    Invoke-SdkTool $java -jar "$bt/lib/apksigner.jar" sign --ks $keystore --ks-key-alias underbough --ks-pass env:UB_LOCAL_SIGN --v4-signing-enabled false --out "$work/signed.apk" "$work/aligned.apk"
    $env:UB_LOCAL_SIGN = $null
    Invoke-SdkTool $java -jar "$bt/lib/apksigner.jar" verify --verbose --print-certs "$work/signed.apk"
    Invoke-SdkTool "$bt/zipalign.exe" -c -P 16 4 "$work/signed.apk"
    $zip = [IO.Compression.ZipFile]::OpenRead("$work/signed.apk")
    try {
        $entry = $zip.GetEntry('assets/underbough.bin')
        $stream = $entry.Open()
        try {
            $inside = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash
        } finally { $stream.Dispose() }
        if ($inside -ne $bundleHash) { throw 'Packaged game differs from source' }
        if ($zip.Entries.FullName -match '\.(jks|p12|dpapi|keystore)$') { throw 'Unexpected signing files' }
        if ($null -eq $zip.GetEntry('classes.dex')) { throw 'Application code missing' }
    } finally { $zip.Dispose() }
    Write-Output "Verified game SHA256 $inside"
    [IO.File]::Move("$work/signed.apk",$out,$true)
    Get-FileHash -LiteralPath $out -Algorithm SHA256 | Format-List
} finally {
    $env:UB_LOCAL_SIGN = $null
    # Delete only the unique build directory created by this invocation.
    $actual = (Get-Item -LiteralPath $work).FullName
    if ($actual -eq [IO.Path]::GetFullPath($work) -and
        (Split-Path -Parent $actual) -eq (Join-Path $here 'build') -and
        !(Get-ChildItem -LiteralPath $actual -Force -Recurse -Attributes ReparsePoint)) {
        Remove-Item -LiteralPath $actual -Recurse -Force
    }
}
