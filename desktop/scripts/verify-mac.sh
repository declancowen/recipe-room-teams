#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
directory=${1:-dist}
if [ "$#" -gt 0 ]; then shift; fi
if [ "$#" -eq 0 ]; then set -- arm64 x64; fi
expected_team=$(node -p "require('./package.json').releaseTeamId")
version=$(node -p "require('./package.json').version")
test -n "${APPLE_API_KEY:-}" && test -f "$APPLE_API_KEY" && test -n "${APPLE_API_KEY_ID:-}" && test -n "${APPLE_API_ISSUER:-}" || { echo 'API-key notarization credentials are missing.' >&2; exit 1; }
arch_args=()
for arch in "$@"; do
  case "$arch" in
    arm64) app="$directory/mac-arm64/Recipe Room.app"; native_arch=arm64 ;;
    x64) app="$directory/mac/Recipe Room.app"; native_arch=x86_64 ;;
    *) echo 'Expected arm64 or x64.' >&2; exit 1 ;;
  esac
  lipo "$app/Contents/MacOS/Recipe Room" -verify_arch "$native_arch"
  codesign --verify --deep --strict "$app"
  details=$(codesign --display --verbose=4 "$app" 2>&1)
  test "$(printf '%s\n' "$details" | sed -n 's/^Identifier=//p')" = co.cowen.reciperoom
  printf '%s\n' "$details" | grep -q '^Authority=Developer ID Application:'
  test "$(printf '%s\n' "$details" | sed -n 's/^TeamIdentifier=//p')" = "$expected_team"
  spctl --assess --type execute --verbose "$app"
  xcrun stapler validate "$app"
  image="$directory/Recipe-Room-$version-$arch.dmg"
  hdiutil verify "$image"
  xcrun notarytool submit "$image" --key "$APPLE_API_KEY" --key-id "$APPLE_API_KEY_ID" --issuer "$APPLE_API_ISSUER" --wait
  xcrun stapler staple "$image"
  xcrun stapler validate "$image"
  spctl --assess --type open --context context:primary-signature --verbose "$image"
  # Check the actual installer without opening its app or a Finder window.
  mounted=$(mktemp -d)
  trap 'hdiutil detach "$mounted" >/dev/null 2>&1 || true; rmdir "$mounted" 2>/dev/null || true' EXIT
  hdiutil attach -readonly -nobrowse -noautoopen -mountpoint "$mounted" "$image"
  test -d "$mounted/Recipe Room.app" || { echo 'Installer is missing Recipe Room.app.' >&2; exit 1; }
  test -L "$mounted/Applications" || { echo 'Installer is missing its Applications link.' >&2; exit 1; }
  test "$(readlink "$mounted/Applications")" = /Applications || { echo 'Installer Applications link has the wrong destination.' >&2; exit 1; }
  test -s "$mounted/.DS_Store" || { echo 'Installer is missing its Finder layout.' >&2; exit 1; }
  # The pinned dmgbuild copies the combined standard/retina image to this file.
  test -s "$mounted/.background.tiff" || { echo 'Installer is missing its branded background image.' >&2; exit 1; }
  hdiutil detach "$mounted"
  rmdir "$mounted"
  trap - EXIT
  temporary=$(mktemp -d)
  trap 'rm -rf "$temporary"' EXIT
  ditto -x -k "$directory/Recipe-Room-$version-$arch.zip" "$temporary"
  lipo "$temporary/Recipe Room.app/Contents/MacOS/Recipe Room" -verify_arch "$native_arch"
  codesign --verify --deep --strict "$temporary/Recipe Room.app"
  details=$(codesign --display --verbose=4 "$temporary/Recipe Room.app" 2>&1)
  test "$(printf '%s\n' "$details" | sed -n 's/^Identifier=//p')" = co.cowen.reciperoom
  test "$(printf '%s\n' "$details" | sed -n 's/^TeamIdentifier=//p')" = "$expected_team"
  printf '%s\n' "$details" | grep -q '^Authority=Developer ID Application:'
  spctl --assess --type execute "$temporary/Recipe Room.app"
  xcrun stapler validate "$temporary/Recipe Room.app"
  rm -rf "$temporary"
  trap - EXIT
  arch_args+=("--arch=$arch")
done
node scripts/verify-release.mjs "$directory" --refresh "${arch_args[@]}"
node scripts/verify-release.mjs "$directory" "${arch_args[@]}"
