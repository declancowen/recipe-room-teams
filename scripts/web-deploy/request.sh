#!/bin/sh
# Root-owned forced command. The only sudo grant runs this file without arguments.
set -eu
if [ "$(/usr/bin/id -u)" != 0 ]; then
    # This file also replaces the account's login shell. Only accept sshd's
    # invocation of our own forced command, never a shell or a subsystem.
    [ "$#" -eq 2 ] && [ "$1" = -c ] && [ "$2" = /usr/local/lib/recipe-room-web/request ] || exit 64
    # SSH command strings cannot contain NUL. Never interpret one as shell input.
    # Forward one token line plus one overflow byte for the privileged parser.
    { printf '%s\000' "${SSH_ORIGINAL_COMMAND-}"; /usr/bin/head -c 2050; } |
        /usr/bin/sudo -n /usr/local/lib/recipe-room-web/request
    exit $?
fi

[ "$#" -eq 0 ] || exit 64
# Keep the credential mount private to this unit, even if its process is killed.
exec /usr/bin/systemd-run --unit=recipe-room-web-release --quiet --collect --wait --pipe \
    --property=LimitCORE=0 --property=MemorySwapMax=0 \
    --property=TemporaryFileSystem=/var/lib/recipe-room-web/auth:mode=0700,noswap \
    /usr/local/lib/recipe-room-web/deploy.py
