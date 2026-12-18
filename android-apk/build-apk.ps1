$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$apkDir = $PSScriptRoot
$buildDir = Join-Path $apkDir "build"
$resDir = Join-Path $apkDir "res"
$srcDir = Join-Path $apkDir "src"
$manifest = Join-Path $apkDir "AndroidManifest.xml"
$outApk = Join-Path $root "Study.apk"
$publicApk = Join-Path $root "public\Study.apk"
$keystore = Join-Path $apkDir "duochat.keystore"

$jbrBin = "C:\Program Files\Android\Android Studio\jbr\bin"
$sdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$buildTools = Join-Path $sdk "build-tools\36.0.0"
$androidJar = Join-Path $sdk "platforms\android-37.0\android.jar"

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:PATH = "$jbrBin;$buildTools;$env:PATH"

if (Test-Path $buildDir) { Remove-Item -Recurse -Force $buildDir }
New-Item -ItemType Directory -Path "$buildDir\res_compiled", "$buildDir\gen", "$buildDir\classes", "$buildDir\dex" | Out-Null

Write-Host "1. Compiling resources with aapt2..."
& "$buildTools\aapt2.exe" compile --dir $resDir -o "$buildDir\res_compiled\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "2. Linking resources with aapt2..."
& "$buildTools\aapt2.exe" link `
    -o "$buildDir\unsigned.apk" `
    -I $androidJar `
    --manifest $manifest `
    --java "$buildDir\gen" `
    --auto-add-overlay `
    "$buildDir\res_compiled\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "3. Compiling Java sources with javac..."
$javaFiles = @(Get-ChildItem -Recurse -Path $srcDir, "$buildDir\gen" -Filter "*.java" | Select-Object -ExpandProperty FullName)
& "$jbrBin\javac.exe" -source 11 -target 11 -classpath $androidJar -d "$buildDir\classes" $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "4. Converting bytecode to DEX with d8..."
$classFiles = @(Get-ChildItem -Recurse -Path "$buildDir\classes" -Filter "*.class" | Select-Object -ExpandProperty FullName)
$quotedClasses = ($classFiles | ForEach-Object { '"' + $_ + '"' }) -join ' '
& cmd.exe /c "`"$buildTools\d8.bat`" --min-api 24 --lib `"$androidJar`" --output `"$buildDir\dex`" $quotedClasses"
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "5. Adding classes.dex to APK..."
& "$jbrBin\jar.exe" uf "$buildDir\unsigned.apk" -C "$buildDir\dex" "classes.dex"
if ($LASTEXITCODE -ne 0) { throw "jar uf failed" }

Write-Host "6. Aligning APK with zipalign..."
& "$buildTools\zipalign.exe" -f 4 "$buildDir\unsigned.apk" "$buildDir\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

if (-not (Test-Path $keystore)) {
    Write-Host "7. Generating signing keystore..."
    & "$jbrBin\keytool.exe" -genkeypair -v `
        -keystore $keystore `
        -alias duochat `
        -keyalg RSA `
        -keysize 2048 `
        -validity 10000 `
        -storepass duochat123 `
        -keypass duochat123 `
        -dname "CN=DuoChat, OU=App, O=PrivateDuoChat, L=Local, S=Local, C=IN"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

Write-Host "8. Signing APK with apksigner..."
& cmd.exe /c "`"$buildTools\apksigner.bat`" sign --ks `"$keystore`" --ks-pass pass:duochat123 --key-pass pass:duochat123 --ks-key-alias duochat --out `"$outApk`" `"$buildDir\aligned.apk`""
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

Copy-Item -Path $outApk -Destination $publicApk -Force
Write-Host "APK built successfully: $outApk (and $publicApk)"
Get-Item $outApk | Select-Object FullName, Length
