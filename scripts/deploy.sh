#!/bin/sh
# Build and start (or update) the production stack, then obtain the TLS
# certificate if none exists yet. Safe to run again after every git pull.
#
#   ./scripts/deploy.sh
. "$(dirname "$0")/common.sh"

for name in DJANGO_SECRET_KEY POSTGRES_DB POSTGRES_USER POSTGRES_PASSWORD; do
    [ -n "$(env_value "$name")" ] || die "$name is empty in .env"
done

echo "==> Building images and starting containers for https://$PUBLIC_HOSTNAME"
$COMPOSE up -d --build --remove-orphans

echo "==> Waiting for Django to answer through Nginx"
# An unauthenticated /users/me/ returns 401 once Gunicorn is serving (502
# while it still starts). The request goes to this machine (--resolve), not
# through DNS; -k: the certificate may still be self-signed.
i=0
until [ "$(curl -ks -o /dev/null -w '%{http_code}' \
        --resolve "$PUBLIC_HOSTNAME:443:127.0.0.1" \
        "https://$PUBLIC_HOSTNAME/api/v1/users/me/")" = "401" ]; do
    i=$((i + 1))
    [ "$i" -lt 60 ] || die "backend did not come up; check: $COMPOSE logs backend"
    sleep 2
done

if $COMPOSE exec -T nginx test -s /etc/letsencrypt/live/fieldops/fullchain.pem; then
    echo "==> TLS certificate already present (renewed automatically by the certbot service)"
else
    echo "==> No TLS certificate yet: requesting one"
    "$ROOT/scripts/issue-cert.sh"
fi

$COMPOSE ps
echo "==> Done: https://$PUBLIC_HOSTNAME"
