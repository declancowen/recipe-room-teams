#!/bin/zsh
set -euo pipefail
cd "${0:A:h}/../.."
uptime
build_load=$(sysctl -n vm.loadavg | awk '{print $2}')
if awk "BEGIN {exit !($build_load > 20)}"; then echo 'Load above 20; no iOS build started.'; exit 75; fi
build_free=$(df -Pk . | awk 'NR==2 {print $4}')
if (( build_free < 12582912 )); then echo 'Less than 12 GB free; no iOS build started.'; exit 75; fi
export DEVELOPER_DIR=${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}
if [[ ! -x "$DEVELOPER_DIR/usr/bin/xcodebuild" ]]; then echo 'Xcode with the iOS SDK is required for the app build.'; exit 69; fi
xcodebuild -project ios/RecipeRoom.xcodeproj -scheme RecipeRoom -configuration Debug \
 -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/DerivedData \
 CODE_SIGNING_ALLOWED=NO -jobs 1 build
