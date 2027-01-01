#!/usr/bin/env bash
# Rebuild this checkout of Recipe Room, then replace app and worker together.
#
#   git fetch origin && git merge --ff-only origin/main
#   scripts/update.sh --dry-run    # inspect source, build and restart plan
#   scripts/update.sh --yes        # rebuild this checkout, including its web app
#
# A version argument is accepted only when it matches this checkout; it never
# selects a registry image. Git selects the source revision. No git mutation,
# release download or upstream fallback occurs here. Keep an off-machine backup.
# The app backs up before migrations; migrations only move forward.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '%s\n' "$*"; }
die() { say "$*" >&2; exit 1; }
yes=0 dry=0 requested=''
while [ $# -gt 0 ]; do
  case "$1" in
    --yes|-y) yes=1 ;;
    --dry-run) dry=1 ;;
    -h|--help) sed -n '2,/^set /s/^# \{0,1\}//p' "$0" | sed '$d'; exit 0 ;;
    -*) die "Unknown option $1. See scripts/update.sh --help." ;;
    *) [ -z "$requested" ] || die 'Give at most one version.'; requested=${1#v} ;;
  esac
  shift
done
[ ! -L .env ] || die '.env is a link. Make it a plain file and run this again.'
[ -f .env ] || die 'No .env here. Run scripts/setup.sh first.'
command -v docker >/dev/null || die 'Docker with Compose 2.24 or newer is required.'
command -v git >/dev/null || die 'git is required to identify the source revision.'
docker compose version >/dev/null
# Read values as data, never execute a .env file.
stored() { sed -n "s/^$1=//p" .env | tail -1 | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/"; }
version=$(sed -n "s/^export const VERSION = '\([0-9.]*\)'.*/\1/p" server/src/version.ts)
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die 'Cannot read server/src/version.ts.'
[ -z "$requested" ] || [ "$requested" = "$version" ] || die "This checkout is $version, not $requested. Select the desired fork source in git first."
sha=$(git rev-parse HEAD)
[[ "$sha" =~ ^[a-f0-9]{40}$ ]] || die 'Cannot identify this checkout commit.'
# Shipping a dirty tree would give /health a commit that is not its source.
[ -z "$(git status --porcelain --untracked-files=normal)" ] || die 'Commit or set aside source changes before updating, so GIT_SHA identifies exactly what is built.'
previous=$(stored GIT_SHA)
[[ "$previous" =~ ^[a-f0-9]{40}$ ]] || previous=''
if [ -n "$previous" ] && ! git merge-base --is-ancestor "$previous" "$sha"; then
  die 'This source does not descend from the installed commit. For a downgrade or branch change, review compatibility and restore a pre-update backup if needed, then rebuild manually. See docs/self-hosting.md.'
fi
# Legacy TUFF_UPDATE_WAIT remains readable for existing automation.
wait=${RECIPE_ROOM_UPDATE_WAIT:-${TUFF_UPDATE_WAIT:-300}}
[[ "$wait" =~ ^[1-9][0-9]*$ ]] || die 'RECIPE_ROOM_UPDATE_WAIT must be a positive number of seconds.'
# Use the source files we own, including when migrating an old .env which
# still names the former image-only compose route. Keep the optional proxy.
files=docker-compose.prod.yml:docker-compose.build.yml
case "$(stored COMPOSE_FILE)" in
  docker-compose.prod.yml:docker-compose.traefik.yml|docker-compose.prod.yml:docker-compose.build.yml:docker-compose.traefik.yml) files=$files:docker-compose.traefik.yml ;;
  ''|docker-compose.prod.yml|docker-compose.prod.yml:docker-compose.build.yml) ;;
  *) die 'Custom COMPOSE_FILE: review its overrides and update manually using the fork source build. See docs/self-hosting.md.' ;;
esac
dc() { COMPOSE_FILE="$files" GIT_SHA="$sha" docker compose "$@"; }
say "Recipe Room $version, source $sha"
say "Build app and worker from this checkout as recipe-room:$sha; no registry image will be pulled."
say "Compose: $files"
if [ "$dry" = 1 ]; then
  say 'Dry run: no build, restart, git fetch, database change or .env write.'
  exit 0
fi
if [ "$yes" != 1 ]; then
  [ -t 0 ] || die 'Use --yes for a noninteractive update.'
  printf 'Build and run this source revision? [y/N] '
  read -r answer
  case "$answer" in y|Y|yes|YES) ;; *) say 'Nothing changed.'; exit 0 ;; esac
fi
# Immutable local tag per commit. Existing containers keep running if build fails.
dc build app worker || die 'Build failed. Running containers and .env are unchanged.'
# Verify the named image exists before switching either process.
docker image inspect "recipe-room:$sha" >/dev/null || die 'The source image was not produced; nothing was restarted.'
# Atomic metadata write after the build. Existing secrets stay; the file remains private.
tmp=$(umask 077; mktemp .env.update.XXXXXX)
trap 'rm -f "$tmp"' EXIT
awk -v sha="$sha" -v version="$version" -v files="$files" '
  !/^(GIT_SHA|TUFF_VERSION|RECIPE_ROOM_VERSION|COMPOSE_FILE)=/ { print }
  END { print "GIT_SHA=" sha; print "RECIPE_ROOM_VERSION=" version; print "COMPOSE_FILE=" files }
' .env > "$tmp"
chmod 600 "$tmp"
mv -f "$tmp" .env
started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
failed() {
  say 'Update did not complete. Inspect: docker compose logs --tail 100 app worker' >&2
  say "Source image: recipe-room:$sha. The app log identifies any pre-migration backup under /backups." >&2
  say 'If a migration ran, restore that backup with scripts/restore.sh before running older code.' >&2
  if [ -n "$previous" ]; then
    say "After confirming the schema is compatible or restoring the backup, the prior local image can be started with:" >&2
    say "  GIT_SHA=$previous docker compose up -d --no-build --pull never" >&2
    say 'Then set GIT_SHA in .env to that revision. Keep prior images until the update is verified.' >&2
  else
    say 'The previous image revision is unknown; keep old containers/images and use your backup recovery plan.' >&2
  fi
  exit 1
}
# A pull/build during the switch could replace the tested image. Both use exactly the built tag.
dc up -d --no-build --pull never || failed
deadline=$(( $(date +%s) + wait ))
while :; do
  app=$(dc ps -q app 2>/dev/null || true)
  state=$( [ -n "$app" ] && docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$app" 2>/dev/null || true)
  if [ "$state" = 'running healthy' ]; then
    running=$(dc exec -T app node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/health').then(r=>r.json()).then(j=>console.log(j.version+' '+j.commit)).catch(()=>console.log(''))" 2>/dev/null | tr -d '\r' || true)
    if [ "$running" = "$version ${sha:0:7}" ]; then break; fi
  fi
  case "$state" in exited*|dead*) failed ;; esac
  if [ "$(date +%s)" -ge "$deadline" ]; then
    # A large backup or migration may legitimately outlast the ordinary deadline.
    dc logs --no-color --since "$started" app 2>/dev/null \
      | grep -E '\[backup\]|\[migrate\]|migrated:|schema already current' | tail -1 \
      | grep -qE 'Backing up the database|Applying [0-9]+ migration' || failed
  fi
  sleep 3
done
worker=$(dc ps --status running -q worker 2>/dev/null || true)
[ -n "$worker" ] || failed
app_image=$(docker inspect -f '{{.Image}}' "$app")
worker_image=$(docker inspect -f '{{.Image}}' "$worker")
[ -n "$app_image" ] && [ "$app_image" = "$worker_image" ] || failed
say "Recipe Room $version (${sha:0:7}) is healthy; app and worker run the same image $app_image."
say 'Check Server settings and the app log for the pre-migration backup. Keep off-machine backups too.'
