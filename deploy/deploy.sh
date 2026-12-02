#!/usr/bin/env bash
#
# Deploys the latest code from GitHub on this server. GitHub Actions runs it after every push to main
# (.github/workflows/deploy.yml), and you can run it by hand:  bash deploy/deploy.sh
#
#   1. Keeps the running version as inspyrex:previous, for rolling back.
#   2. Pulls the latest code.
#   3. Builds the new images while the site keeps running.
#   4. Tries the new version in a temporary side container. If it doesn't start and pass /api/health, the
#      deploy stops here: the live site and the database are untouched.
#   5. Updates the database tables (prisma db push). A change that would delete data is refused, and the
#      deploy stops before anything is restarted.
#   6. Swaps the live app container for the new one. Caddy holds visitors' requests while it starts.
#   7. Checks /api/health again. If the new version fails, the previous one is put back.
# Any failure exits with an error, so GitHub shows the deploy as failed.

# shellcheck disable=SC2317 # trial_check and live_check below are called through wait_for
set -euo pipefail

cd "$(dirname "$0")/.."

LIVE_HEALTH_URL="http://127.0.0.1:${APP_PORT:-3000}/api/health"
TRIAL_CONTAINER=inspyrex-trial
TRIAL_PORT=3999
WAIT_SECONDS=60

log() { echo "[deploy $(date -u +%H:%M:%S)] $*"; }

# Waits until the check command succeeds. Gives up early if the given container has stopped or restarted
# (the app crashed), or after WAIT_SECONDS.
wait_for() {
  local container=$1; shift
  local waited=0
  until "$@" > /dev/null 2>&1; do
    if [ "$(docker inspect -f '{{.State.Running}} {{.RestartCount}}' "$container" 2>/dev/null)" != "true 0" ]; then return 1; fi
    if [ "$waited" -ge "$WAIT_SECONDS" ]; then return 1; fi
    sleep 1
    waited=$((waited + 1))
  done
}

# Undoes step 3, so a later restart or reboot can't start the broken image.
restore_previous_tag() {
  if [ "$has_previous" = 1 ]; then docker tag inspyrex:previous inspyrex:latest; fi
}

# 1. Remember what's running now.
if docker image inspect inspyrex:latest > /dev/null 2>&1; then
  docker tag inspyrex:latest inspyrex:previous
  has_previous=1
else
  has_previous=0
fi

# 2. Latest code. --ff-only refuses if someone edited files on the server, instead of mixing them in.
log "Pulling the latest code"
git pull --ff-only
log "Deploying $(git log -1 --format='%h %s')"

# 3. Build the app and tools images (cached layers make this quick when little changed).
log "Building"
docker compose --profile tools build

# 4. Trial run: the new image, on its own port inside its own container, with the real settings.
log "Trying the new version before switching"
docker rm -f "$TRIAL_CONTAINER" > /dev/null 2>&1 || true
docker compose run -d --no-deps --name "$TRIAL_CONTAINER" -e PORT="$TRIAL_PORT" app > /dev/null
trial_check() {
  docker exec "$TRIAL_CONTAINER" node -e \
    "fetch('http://127.0.0.1:$TRIAL_PORT/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
}
if ! wait_for "$TRIAL_CONTAINER" trial_check; then
  log "The new version didn't start. Nothing was changed on the live site. Its log:"
  docker logs --tail 40 "$TRIAL_CONTAINER" 2>&1 || true
  docker rm -f "$TRIAL_CONTAINER" > /dev/null 2>&1 || true
  restore_previous_tag
  exit 1
fi
docker rm -f "$TRIAL_CONTAINER" > /dev/null
log "Trial run passed"

# 5. Make the database match schema.prisma. Does nothing when there's no change.
log "Updating the database tables"
if ! docker compose run --rm tools; then
  log "The table update failed (see above). Nothing was restarted."
  restore_previous_tag
  exit 1
fi

# 6. Swap the live app container. Services that didn't change (Caddy, a local database) keep running.
log "Switching to the new version"
docker compose up -d

# 7. Check the live app, and roll back if needed.
live_check() { curl -fsS --max-time 3 "$LIVE_HEALTH_URL"; }
live_container() { docker compose ps -q app; }
if wait_for "$(live_container)" live_check; then
  log "Healthy. The new version is live."
  docker image prune -f > /dev/null # remove untagged leftovers from earlier builds
  exit 0
fi

log "The new version isn't healthy. Its last log lines:"
docker compose logs --tail 40 app || true
if [ "$has_previous" = 1 ]; then
  log "Rolling back to the previous version"
  restore_previous_tag
  docker compose up -d --force-recreate app
  if wait_for "$(live_container)" live_check; then
    log "Rolled back. The previous version is live again; fix the problem and push again."
  else
    log "The previous version isn't healthy either. Check: docker compose logs app"
  fi
fi
exit 1
