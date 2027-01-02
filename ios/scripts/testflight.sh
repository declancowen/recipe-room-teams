#!/bin/sh
# Archive the iOS app and send it to TestFlight, for the team's own testers.
#
#   ASC_KEY_ID=… ASC_ISSUER_ID=… ASC_KEY_PATH=/path/to/AuthKey.p8 TEAM_ID=… \
#   PROFILE_NAME='Recipe Room Teams App Store' RECIPE_ROOM_SERVER_URL=https://… \
#   ./ios/scripts/testflight.sh
#
# The Apple Distribution certificate has to be in a keychain that codesign
# searches, and the App Store profile in Xcode's profiles folder.
#
# `--dry-run` signs the app and keeps it on this machine instead of sending it.
#
# The archive is made unsigned and signed on export.
# ponytail: that drops entitlements. The app has none yet; with the first
# one (push), sign the archive with the same profile instead.
set -eu
: "${ASC_KEY_ID:?}" "${ASC_ISSUER_ID:?}" "${ASC_KEY_PATH:?}" "${TEAM_ID:?}" \
  "${PROFILE_NAME:?}" "${RECIPE_ROOM_SERVER_URL:?}"
cd "$(dirname "$0")/.."

destination=upload
[ "${1:-}" = "--dry-run" ] && destination=export
if [ "$destination" = upload ] && [ -n "$(git status --porcelain)" ]; then
  echo "Commit your changes first: what testers get must be a commit." >&2
  exit 1
fi

# Every upload needs a higher number than the last.
build=$(date -u +%Y%m%d%H%M)
out=$(mktemp -d)
[ "$destination" = upload ] && trap 'rm -rf "$out"' EXIT

xcodebuild -project RecipeRoom.xcodeproj -scheme RecipeRoom -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath DerivedData \
  -archivePath "$out/RecipeRoom.xcarchive" \
  CURRENT_PROJECT_VERSION="$build" DEVELOPMENT_TEAM="$TEAM_ID" CODE_SIGNING_ALLOWED=NO \
  RECIPE_ROOM_SERVER_URL="$RECIPE_ROOM_SERVER_URL" \
  -jobs 1 -quiet archive

cat > "$out/options.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>$destination</string>
<key>teamID</key><string>$TEAM_ID</string>
<key>signingStyle</key><string>manual</string>
<key>signingCertificate</key><string>Apple Distribution</string>
<key>provisioningProfiles</key><dict><key>teams.reciperoom.mobile</key><string>$PROFILE_NAME</string></dict>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>testFlightInternalTestingOnly</key><true/>
</dict></plist>
EOF

xcodebuild -exportArchive -archivePath "$out/RecipeRoom.xcarchive" \
  -exportOptionsPlist "$out/options.plist" -exportPath "$out/export" \
  -allowProvisioningUpdates -authenticationKeyID "$ASC_KEY_ID" \
  -authenticationKeyIssuerID "$ASC_ISSUER_ID" -authenticationKeyPath "$ASC_KEY_PATH"

if [ "$destination" = upload ]; then
  echo "Sent build $build of $(git rev-parse --short HEAD) to TestFlight."
else
  echo "Signed build $build is in $out/export"
fi
