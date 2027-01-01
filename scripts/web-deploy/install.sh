#!/bin/bash
# Run as root on the Ubuntu host from a trusted release bundle. Never invoked by CI.
set -euo pipefail
umask 077
export PATH=/usr/local/bin:/usr/sbin:/usr/bin:/bin LC_ALL=C
lib=/usr/local/lib/recipe-room-web
config=/etc/recipe-room-web
state=/var/lib/recipe-room-web
home=/var/lib/rr-deploy
rule=/etc/sudoers.d/rr-web
unit=recipe-room-web-release.service
source_dir=$(cd -- "$(dirname -- "$0")" && pwd -P)
shell=$lib/request
keys=$home/.ssh/authorized_keys

fail() { echo "$*" >&2; exit 1; }
exists() { [[ -e "$1" || -L "$1" ]]; }
idle() {
    [[ $(systemctl show -p LoadState --value "$unit") == not-found ]] ||
        fail "Release unit present. Wait for it to finish before changing access."
}
account() {
    [[ $(getent passwd rr-deploy | cut -d: -f6,7) == "$home:$shell" &&
       $(id -nG rr-deploy) == rr-deploy && $(id -u rr-deploy) != 0 &&
       $(passwd -S rr-deploy | cut -d' ' -f2) == L ]] ||
        fail "Unexpected account, shell, groups or password state."
}
[[ $EUID == 0 ]] || fail "Run as root."
[[ ( $# == 3 && $1 == install ) || ( $# == 1 && $1 == remove ) ]] ||
    fail "Use install APP_DIRECTORY ED25519_PUBLIC_KEY_FILE or remove."
exec 9>/run/lock/recipe-room-web-install.lock
flock -n 9 || fail "Another installer is active."
idle
for dir in "$home" "$home/.ssh" "$state" "$state/auth" "$config" "$lib"; do
    if exists "$dir"; then
        [[ -d "$dir" && ! -L "$dir" && $(stat -c %u "$dir") == 0 ]] || fail "Unsafe target directory."
    fi
done
if ! exists "$state/.managed-v1"; then
    for path in "$home" "$state" "$config" "$lib" "$rule"; do
        if exists "$path"; then fail "Refusing an unmanaged installation."; fi
    done
    if getent passwd rr-deploy >/dev/null || getent group rr-deploy >/dev/null; then
        fail "Refusing an existing account or group."
    fi
    if [[ $1 == remove ]]; then exit 0; fi
fi
if getent passwd rr-deploy >/dev/null; then account; fi

if [[ $1 == remove ]]; then
    rm -f -- "$keys"
    idle
    rm -f -- "$rule"
    visudo -c >/dev/null
    if getent passwd rr-deploy >/dev/null; then userdel rr-deploy; fi
    if getent group rr-deploy >/dev/null; then groupdel rr-deploy; fi
    rm -f -- "$shell" "$lib/gh" "$lib/deploy.py" "$lib/public.py" "$config/inventory.cjs" "$config/app"
    for dir in "$home/.ssh" "$home" "$config" "$lib" "$state/auth"; do
        if exists "$dir"; then rmdir -- "$dir"; fi
    done
    echo "Access removed. Release receipts and the management marker are retained."
    exit 0
fi

app=$(realpath -e -- "$2")
[[ -f "$app/docker-compose.vps.yml" && -f "$app/docker-compose.prod.yml" &&
   -f "$app/.env" && ! -L "$app/.env" && $(stat -c %a "$app/.env") == 600 &&
   "$source_dir" != "$app/"* ]] || fail "Check the live app directory and separate release bundle."
if exists "$config/app"; then
    [[ -L "$config/app" && $(readlink "$config/app") == "$app" ]] || fail "Refusing to retarget the app."
fi
read -r kind key _ < "$3"
[[ $kind == ssh-ed25519 && $key =~ ^[A-Za-z0-9+/]{68}$ ]] || fail "Expected a single Ed25519 public key."
printf '%s %s\n' "$kind" "$key" | ssh-keygen -lf - >/dev/null
for tool in docker curl tar sha256sum git findmnt runuser systemd-run sudo sshd visudo; do
    command -v "$tool" >/dev/null || fail "Missing $tool."
done
/usr/bin/python3 -I -c 'import sys; sys.exit(sys.version_info < (3, 11))'
docker compose version >/dev/null
# Verify the official Linux archive before extracting or running the private CLI.
stage_verifier() {
    local version=2.108.0
    local digest=09e70fd99387e52be0194131aafbac111d3404970ccc0a936f77654bba5f691e
    local package="gh_${version}_linux_amd64"
    curl -qfsSL --proto '=https' --proto-redir '=https' --max-time 180 --retry 2 \
        -o "$stage/gh.tar.gz" "https://github.com/cli/cli/releases/download/v$version/$package.tar.gz"
    printf '%s  %s\n' "$digest" "$stage/gh.tar.gz" | sha256sum -c - >/dev/null ||
        fail "GitHub CLI checksum mismatch."
    tar -xOzf "$stage/gh.tar.gz" "$package/bin/gh" > "$stage/gh"
    chmod 0700 "$stage/gh"
    local help_text flag
    help_text=$("$stage/gh" attestation verify --help)
    for flag in --source-digest --source-ref --signer-workflow --deny-self-hosted-runners; do
        [[ $help_text == *"$flag"* ]] || fail "Private GitHub CLI lacks $flag."
    done
}

[[ $(uname -m) == x86_64 ]] || fail "This release requires Linux amd64."
stage=$(mktemp -d /usr/local/lib/.rr-web.XXXXXX)
candidate=
trap 'rm -f -- "$stage/gh.tar.gz" "$stage/gh" ${candidate:+"$candidate"}; rmdir -- "$stage"' EXIT
stage_verifier
/usr/sbin/sshd -t
visudo -c >/dev/null
install -d -m 0700 "$state" "$state/auth" "$config"
touch "$state/.managed-v1"
install -d -m 0755 "$lib" "$home" "$home/.ssh"
rm -f -- "$keys"
idle
install -m 0700 "$stage/gh" "$lib/gh"
install -m 0755 "$source_dir/request.sh" "$shell"
install -m 0700 "$source_dir/deploy.py" "$lib/deploy.py"
install -m 0600 "$source_dir/public.py" "$lib/public.py"
install -m 0600 "$source_dir/inventory.cjs" "$config/inventory.cjs"
if ! exists "$config/app"; then ln -s -- "$app" "$config/app"; fi
if ! getent passwd rr-deploy >/dev/null; then
    useradd --system --user-group --no-create-home --home-dir "$home" --shell "$shell" rr-deploy
fi
account

# Decline an incompatible host policy. Do not reconfigure or restart the shared sshd.
policy=$(/usr/sbin/sshd -T -C user=rr-deploy,host=localhost,addr=127.0.0.1)
for setting in 'pubkeyauthentication yes' 'usepam yes' 'permituserenvironment no' \
               'authorizedkeyscommand none' 'trustedusercakeys none' 'forcecommand none'; do
    grep -Fxq "$setting" <<<"$policy" || fail "Check sshd setting $setting."
done
grep -Eq '^authorizedkeysfile \.ssh/authorized_keys( \.ssh/authorized_keys2)?$' <<<"$policy" ||
    fail "Unexpected SSH key path."
if exists "$home/.ssh/authorized_keys2"; then fail "Unexpected second SSH key file."; fi
candidate=$(mktemp /etc/sudoers.d/.rr-web.XXXXXX)
printf 'rr-deploy ALL=(root) NOPASSWD: NOSETENV: NOLOG_INPUT: NOLOG_OUTPUT: %s ""\n' "$shell" > "$candidate"
chmod 0440 "$candidate"
visudo -cf "$candidate" >/dev/null
mv -fT -- "$candidate" "$rule"
visudo -c >/dev/null
sudo -n -l -U rr-deploy "$shell" >/dev/null
for forbidden in /bin/sh /usr/bin/docker /usr/bin/systemd-run; do
    if sudo -n -l -U rr-deploy "$forbidden" >/dev/null 2>&1; then fail "Excess sudo rights."; fi
done
if sudo -n -l -U rr-deploy "$shell" extra >/dev/null 2>&1; then fail "Sudo accepts arguments."; fi

# Exercise the actual sudo and transient unit with requests that must never reach backup.
reject() {
    local status=0
    printf '%s' "$2" | runuser -u rr-deploy -- env SSH_ORIGINAL_COMMAND="$1" "$shell" -c "$shell" || status=$?
    [[ $status == 2 ]] || fail "Expected release input refusal, got $status."
    for _ in {1..30}; do
        if [[ $(systemctl show -p LoadState --value "$unit") == not-found ]]; then return; fi
        sleep 0.1
    done
    fail "Release test unit did not clear."
}
printf -v pair '%040d sha256:%064d' 0 0
reject id ''
reject "$pair" ''
reject "$pair" $'invalid\n'
reject "$pair extra" $'invalid\n'
printf 'restrict,command="%s" %s %s rr-web-actions\n' "$shell" "$kind" "$key" > "$keys"
chmod 0644 "$keys"
echo "Restricted release key installed. Check it over SSH before enabling the workflow secrets."
