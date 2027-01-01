#!/bin/zsh
set -euo pipefail
cd "${0:A:h}/../.."
uptime
load=$(sysctl -n vm.loadavg | awk '{print $2}')
if awk "BEGIN {exit !($load > 20)}"; then echo 'Load above 20; no Swift command started.'; exit 75; fi
free=$(df -Pk . | awk 'NR==2 {print $4}')
if (( free < 12582912 )); then echo 'Less than 12 GB free; stopped.'; exit 75; fi
# Never changes xcode-select. Set DEVELOPER_DIR explicitly to use Xcode once
# its licence and iOS component are ready; CLT remains usable during installation.
if [[ -z ${DEVELOPER_DIR:-} ]]; then
 if [[ -d /Applications/Xcode.app/Contents/Developer ]]; then export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
 else export DEVELOPER_DIR=/Library/Developer/CommandLineTools; fi
fi
flags=()
if [[ $DEVELOPER_DIR == /Library/Developer/CommandLineTools ]]; then
 flags=(-Xswiftc -plugin-path -Xswiftc /Library/Developer/CommandLineTools/usr/lib/swift/host/plugins/testing)
fi
swift "$@" --package-path ios/Core --jobs 1 "${flags[@]}"
