#!/bin/zsh
set -euo pipefail
cd "${0:A:h}/../.."
uptime
load=$(sysctl -n vm.loadavg | awk '{print $2}')
if awk "BEGIN {exit !($load > 20)}"; then echo 'Load above 20; no build started.'; exit 75; fi
free=$(df -Pk . | awk 'NR==2 {print $4}')
if (( free < 12582912 )); then echo 'Less than 12 GB free; no build started.'; exit 75; fi
node ios/scripts/sync.mjs --check
ios/scripts/swift.sh test
ios/scripts/build-ios.sh
