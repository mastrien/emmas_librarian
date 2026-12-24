#!/usr/bin/env bash
# Signs the release APK: signApk.sh <unsigned.apk> <signed.apk>
# Needs ANDROID_HOME, KEYSTORE (path of the .p12) and KEYSTORE_PASSWORD. It is a step of its own, after the build,
# so neither Gradle nor an npm package ever runs with the password in its environment. The key has no alias here:
# apksigner takes the only one in the file, and refuses a file with more than one.
set -euo pipefail

unsigned="$1"
signed="$2"
: "${KEYSTORE:?path of the keystore}" "${KEYSTORE_PASSWORD:?password of the keystore}"
tools="$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)"

aligned="$(mktemp)"
trap 'rm -f "$aligned"' EXIT
"${tools}zipalign" -f -P 16 4 "$unsigned" "$aligned"
"${tools}apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASSWORD --out "$signed" "$aligned"
"${tools}apksigner" verify --verbose --print-certs "$signed"
