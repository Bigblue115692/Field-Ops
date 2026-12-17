#!/bin/sh
# Point Nginx at the Let's Encrypt certificate (certbot --cert-name fieldops)
# when it exists, otherwise at a temporary self-signed certificate so Nginx
# can start and answer the HTTP-01 challenge before the first issuance.
# Prints "changed" when the target changed, so callers know to reload.
set -eu

LIVE=/etc/letsencrypt/live/fieldops
TLS=/etc/nginx/tls
SELF=$TLS/selfsigned

if [ -s "$LIVE/fullchain.pem" ] && [ -s "$LIVE/privkey.pem" ]; then
    cert="$LIVE/fullchain.pem"
    key="$LIVE/privkey.pem"
else
    if [ ! -s "$SELF/fullchain.pem" ]; then
        mkdir -p "$SELF"
        openssl req -x509 -nodes -newkey rsa:2048 -days 30 \
            -subj "/CN=field-ops-bootstrap" \
            -keyout "$SELF/privkey.pem" -out "$SELF/fullchain.pem" 2>/dev/null
    fi
    cert="$SELF/fullchain.pem"
    key="$SELF/privkey.pem"
fi

if [ "$(readlink "$TLS/fullchain.pem" 2>/dev/null || true)" != "$cert" ]; then
    ln -sfn "$cert" "$TLS/fullchain.pem"
    ln -sfn "$key" "$TLS/privkey.pem"
    echo changed
fi
