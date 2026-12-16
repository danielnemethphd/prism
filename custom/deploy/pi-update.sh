#!/usr/bin/env bash
# Update this home's Prism on the Pi: pull the fork, fix folder ownership,
# rebuild and restart. Run from anywhere: bash ~/prism/custom/deploy/pi-update.sh
#
# Why the ownership step: the app container runs as uid 1001 ("nextjs").
# Bind-mounted folders it writes to (data/ for photos, avatars, recipe images
# and soundboard sounds; uploads/) must belong to that uid, or writes fail
# with EACCES and the app returns 500s. A git pull or a folder made by hand on
# the Pi leaves them owned by the Pi user, which is what broke a rebuild before.
set -euo pipefail

cd "$(dirname "$0")/../.."
echo "[pi-update] in $(pwd)"

branch="$(git rev-parse --abbrev-ref HEAD)"
if [ "$branch" != "master" ]; then
  echo "[pi-update] on '$branch', not master. Switch with: git checkout master" >&2
  exit 1
fi

before="$(git rev-parse --short HEAD)"
git pull --ff-only
echo "[pi-update] $before -> $(git rev-parse --short HEAD)"

mkdir -p data uploads backups
# A throwaway root container sets the owner, so no host sudo is needed.
if ! docker run --rm -v "$PWD/data":/d -v "$PWD/uploads":/u alpine \
      sh -c 'chown -R 1001:1001 /d /u'; then
  echo "[pi-update] could not set data/ and uploads/ to uid 1001. Run:" >&2
  echo "  sudo chown -R 1001:1001 data uploads" >&2
  exit 1
fi

docker compose up -d --build
echo "[pi-update] done. Check: docker compose ps && docker logs --tail 50 prism-app"
