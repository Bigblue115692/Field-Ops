#!/bin/sh
# Obtain the first Let's Encrypt certificate for PUBLIC_HOSTNAME (from .env)
# with the HTTP-01 challenge and switch Nginx to it. The certbot service
# renews it automatically afterwards.
#
#   ./scripts/issue-cert.sh            # trusted certificate
#   ./scripts/issue-cert.sh --staging  # untrusted test certificate (no rate limits)
#   ./scripts/issue-cert.sh --force    # replace an existing certificate
#
# Requires the stack to be running (Nginx answers the challenge on port 80),
# PUBLIC_HOSTNAME resolving to this server's Elastic IP, and ports 80 and 443
# open to the internet in the security group.
. "$(dirname "$0")/common.sh"

EXTRA=""
for arg in "$@"; do
    case "$arg" in
        --staging) EXTRA="$EXTRA --staging" ;;
        --force) EXTRA="$EXTRA --force-renewal" ;;
        *) die "unknown option $arg" ;;
    esac
done

EMAIL=$(env_value LETSENCRYPT_EMAIL)
if [ -n "$EMAIL" ]; then
    ACCOUNT="--email $EMAIL"
else
    ACCOUNT="--register-unsafely-without-email"
fi

# Warn early when DNS does not point here yet: Let's Encrypt would fail the
# challenge, and repeated failures count against its rate limits.
resolved=$(getent ahostsv4 "$PUBLIC_HOSTNAME" 2>/dev/null | awk 'NR==1 {print $1}')
own=$(curl -s --max-time 5 https://checkip.amazonaws.com 2>/dev/null || true)
if [ -z "$resolved" ]; then
    die "$PUBLIC_HOSTNAME does not resolve; point it at the Elastic IP in DuckDNS first"
elif [ -n "$own" ] && [ "$resolved" != "$own" ]; then
    die "$PUBLIC_HOSTNAME resolves to $resolved, but this server's public IP is $own; update DuckDNS first"
fi

echo "==> Requesting a certificate for $PUBLIC_HOSTNAME"
# shellcheck disable=SC2086
$COMPOSE run --rm --no-deps --entrypoint certbot certbot certonly \
    --webroot -w /var/www/certbot \
    --cert-name fieldops \
    -d "$PUBLIC_HOSTNAME" \
    --agree-tos --non-interactive \
    $ACCOUNT $EXTRA

echo "==> Switching Nginx to the new certificate"
$COMPOSE exec -T nginx /usr/local/bin/tls-link.sh
$COMPOSE exec -T nginx nginx -s reload
echo "==> HTTPS ready: https://$PUBLIC_HOSTNAME"
