#!/bin/sh
# Renew now instead of waiting for the certbot service (which checks every
# 12 hours), then reload Nginx. Normally not needed.
#
#   ./scripts/renew-cert.sh
. "$(dirname "$0")/common.sh"

$COMPOSE run --rm --no-deps --entrypoint certbot certbot renew --webroot -w /var/www/certbot
$COMPOSE exec -T nginx /usr/local/bin/tls-link.sh
$COMPOSE exec -T nginx nginx -s reload
