# Shared helpers for the deployment scripts. Sourced, not executed.
set -eu

ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT"

COMPOSE="docker compose -f docker-compose.prod.yml"

die() { echo "error: $*" >&2; exit 1; }

[ -f .env ] || die ".env not found in $ROOT (copy it over first; template: .env.production.example)"

# Read one variable from .env without sourcing the whole file (secrets may
# contain shell-special characters). Surrounding quotes are removed.
env_value() {
    grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | sed -e 's/^["'\'']//' -e 's/["'\'']$//'
}

PUBLIC_HOSTNAME=$(env_value PUBLIC_HOSTNAME)
[ -n "$PUBLIC_HOSTNAME" ] || die "PUBLIC_HOSTNAME is empty in .env (e.g. your-name.duckdns.org)"
echo "$PUBLIC_HOSTNAME" | grep -Eq '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$' \
    || die "PUBLIC_HOSTNAME must be a lowercase hostname without scheme or path, got '$PUBLIC_HOSTNAME'"
