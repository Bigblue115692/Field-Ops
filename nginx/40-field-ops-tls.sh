#!/bin/sh
# Runs from the nginx image entrypoint before Nginx starts.
# 1. Link the current certificate (tls-link.sh).
# 2. Start a background loop that picks up a newly issued certificate and
#    reloads Nginx every 12 hours, so certbot renewals take effect without
#    a restart.
set -eu

/usr/local/bin/tls-link.sh >/dev/null

(
    while :; do
        sleep 43200
        /usr/local/bin/tls-link.sh >/dev/null || true
        nginx -s reload || true
    done
) &
