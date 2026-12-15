#!/usr/bin/env bash
# Build BladeMania.apk without Gradle: aapt2 → javac → d8 → zipalign → apksigner.
# Needs an Android SDK with platforms;android-34 and build-tools;34.0.0 (ANDROID_SDK), and a JDK.
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_SDK:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
BT="$SDK/build-tools/34.0.0"
JAR="$SDK/platforms/android-34/android.jar"
OUT=build/apk
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0}"
KS="${KEYSTORE:-build/blademania.keystore}"

node app/build.mjs --android
rm -rf "$OUT" && mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex"
"$BT/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" --manifest android/AndroidManifest.xml -A android/assets \
  --java "$OUT/gen" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" "$OUT/res.zip"
javac --release 8 -Xlint:-options -nowarn -classpath "$JAR" -d "$OUT/classes" $(find android/src "$OUT/gen" -name '*.java')
(cd "$OUT/classes" && jar cf ../classes.jar .)
"$BT/d8" --release --lib "$JAR" --min-api 24 --output "$OUT/dex" "$OUT/classes.jar"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -j ../unsigned.apk classes.dex)
"$BT/zipalign" -p -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -storepass blademania -keypass blademania -alias blademania \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=BladeMania, O=BladeMania" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:blademania --key-pass pass:blademania --out BladeMania.apk "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs BladeMania.apk | head -3
ls -lh BladeMania.apk
