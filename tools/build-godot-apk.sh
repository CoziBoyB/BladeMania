#!/usr/bin/env bash
# Exports the signed Android app from godot/. No Gradle: it uses Godot's prebuilt template.
# Needs Godot 4.7.2 with its Android template, an Android SDK with build-tools 34, and a JDK 17+.
#   ANDROID_SDK=… JAVA_HOME=… KEYSTORE_PASS=… tools/build-godot-apk.sh
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_SDK:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
JH="${JAVA_HOME:-$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")}"
KS="$(realpath "${KEYSTORE:-build/blademania.keystore}")"
PASS="${KEYSTORE_PASS:-blademania}"
G="${GODOT:-godot}"
CFG="${XDG_CONFIG_HOME:-$HOME/.config}/godot/editor_settings-4.7.tres"
[ -f "$CFG" ] || "$G" --headless --path godot --editor --quit >/dev/null 2>&1 || true
sed -i '/^export\/android\/\(android_sdk_path\|java_sdk_path\|debug_keystore\)/d' "$CFG"
printf 'export/android/android_sdk_path = "%s"\nexport/android/java_sdk_path = "%s"\n' "$SDK" "$JH" >> "$CFG"
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH="$KS" GODOT_ANDROID_KEYSTORE_RELEASE_USER="${KEYSTORE_USER:-blademania}" GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD="$PASS"
rm -f BladeMania2.apk BladeMania2.apk.idsig
"$G" --headless --path godot --export-release Android ../BladeMania2.apk 2>&1 | grep -E "ERROR|WARNING|rror:" | grep -vE "leaked|in use" | head -20 || true
[ -f BladeMania2.apk ] || { echo "Export failed" >&2; exit 1; }
BT="$SDK/build-tools/34.0.0"
"$BT/apksigner" verify --print-certs BladeMania2.apk | grep -E "Verified|SHA-256" | head -2
"$BT/aapt2" dump badging BladeMania2.apk | grep -E "^package|sdkVersion|application-label:|native-code|uses-permission"
ls -lh BladeMania2.apk
