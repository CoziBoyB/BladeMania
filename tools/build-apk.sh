#!/usr/bin/env bash
# Builds DrownedDominion.apk from the game. No Gradle: just the Android SDK tools.
# Needs: Java 17+, Android SDK with platforms;android-34 and build-tools;34.0.0 (set ANDROID_HOME).
# Usage: tools/build-apk.sh   (runs npm run build first)
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-/opt/android-sdk}"
BT="$SDK/build-tools/34.0.0"
JAR="$SDK/platforms/android-34/android.jar"
KEY="android/drowned-dominion.keystore"
PASS="${DD_KEY_PASS:-drowned-dominion}"
VERSION=$(node -p "require('./package.json').version")
OUT="out/DrownedDominion-v$VERSION.apk"

npm run build
rm -rf build-android && mkdir -p build-android/{gen,classes,assets/www,compiled} out
cp -r dist/. build-android/assets/www/

if [ ! -f "$KEY" ]; then   # made once; keep it, or updates won't install over the old app
  keytool -genkeypair -keystore "$KEY" -alias dd -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$PASS" -keypass "$PASS" -dname "CN=The Drowned Dominion"
fi

"$BT/aapt2" compile --dir android/res -o build-android/compiled/res.zip
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml -A build-android/assets \
  --version-name "$VERSION" -o build-android/unsigned.apk --java build-android/gen build-android/compiled/res.zip
javac --release 11 -classpath "$JAR" -d build-android/classes $(find android/src build-android/gen -name '*.java') 2>&1 | grep -v "^Picked up" || true
"$BT/d8" --release --min-api 24 --lib "$JAR" --output build-android $(find build-android/classes -name '*.class')
(cd build-android && zip -q -j unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 build-android/unsigned.apk build-android/aligned.apk
"$BT/apksigner" sign --ks "$KEY" --ks-pass "pass:$PASS" --key-pass "pass:$PASS" --out "$OUT" build-android/aligned.apk
"$BT/apksigner" verify "$OUT"
echo "Built $OUT ($(du -h "$OUT" | cut -f1))"
