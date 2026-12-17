# Deploying Field Ops to AWS EC2

Production runs on one EC2 instance with Docker Compose
(`docker-compose.prod.yml`):

| Service | Role |
|---|---|
| `nginx` | Serves the built React app, terminates HTTPS, proxies `/api/` and `/admin/` to Gunicorn, answers Let's Encrypt challenges. The only service with public ports (80, 443). |
| `backend` | Django under Gunicorn (`backend/gunicorn.conf.py`). Applies migrations and runs `collectstatic` on every start. |
| `worker` | Celery worker (AI service history summaries). |
| `db` | PostgreSQL 16, healthchecked; the backend waits for it. |
| `redis` | Celery broker and summary cache. |
| `certbot` | Renews the TLS certificate every 12 hours as needed. |

The app is served at a free DuckDNS hostname (for example
`your-name.duckdns.org`) whose record points at the instance's Elastic IP.
Nothing in the repository names the server: everything specific to the
environment comes from `.env`. Docker Compose reads `PUBLIC_HOSTNAME` from it
and derives the Nginx `server_name`, `DJANGO_ALLOWED_HOSTS`,
`DJANGO_CSRF_TRUSTED_ORIGINS`, `FIELD_OPS_APP_URL` and `PUBSUB_PUSH_AUDIENCE`;
the TLS certificate is issued for the same name. `DJANGO_DEBUG` is always off.
The frontend calls the API with relative `/api/v1` URLs, so its build
contains no hostname.

## 1. EC2 instance and Elastic IP

1. Launch an Ubuntu 24.04 LTS instance (t3.small or larger, 20 GB disk).
2. Allocate an Elastic IP and associate it with the instance.
3. Security group inbound rules:
   - 22/tcp from your own IP only (SSH).
   - 80/tcp from anywhere. Let's Encrypt validates and renews over port 80,
     and Nginx redirects all other HTTP traffic to HTTPS.
   - 443/tcp from anywhere.
4. Install Docker Engine with the Compose plugin and git
   (https://docs.docker.com/engine/install/ubuntu/), then let the `ubuntu`
   user run Docker:

   ```bash
   sudo usermod -aG docker ubuntu   # log out and back in afterwards
   docker compose version
   ```

## 2. Point the DuckDNS hostname at the Elastic IP

Sign in at https://www.duckdns.org, create the subdomain (if needed) and set
its IPv4 address to the Elastic IP by hand. An Elastic IP does not change, so
no DuckDNS updater or token is needed on the server. Check it from any
machine:

```bash
nslookup your-name.duckdns.org    # must return the Elastic IP
```

## 3. Clone the repository

```bash
git clone https://github.com/<owner>/field-ops.git
cd field-ops
```

## 4. Transfer the production `.env`

On your own machine, copy `.env.production.example` to a file outside
the repository (for example `~/field-ops.env.production`) and fill it in:

- `PUBLIC_HOSTNAME`: the DuckDNS hostname, lowercase, without `https://`.
- New production values for `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD`
  (commands are in the template). Don't reuse development values, and
  avoid `$`, which Docker Compose treats as variable interpolation.
- The Gmail, Pub/Sub and Gemini values.

Copy it over and restrict it:

```bash
scp -i <key.pem> ~/field-ops.env.production ubuntu@<ELASTIC_IP>:~/field-ops/.env
ssh -i <key.pem> ubuntu@<ELASTIC_IP> 'chmod 600 ~/field-ops/.env'
```

`.env` is gitignored and excluded from both Docker build contexts.

## 5. Build, launch and enable HTTPS

```bash
./scripts/deploy.sh
```

The script:

1. Checks that `.env` has a valid `PUBLIC_HOSTNAME`, the Django secret key
   and the PostgreSQL settings.
2. Builds the images and starts the stack. Nginx starts with a temporary
   self-signed certificate.
3. Waits until Django answers through Nginx.
4. If no certificate exists yet, runs `scripts/issue-cert.sh`. It checks
   that the hostname resolves to this server, obtains a Let's Encrypt
   certificate for it and switches Nginx to it.

Then create the first Office Admin. Login uses the email address, and the
project keeps `username` equal to `email`, so enter the email for both:

```bash
docker compose -f docker-compose.prod.yml exec backend python manage.py createsuperuser
```

Open `https://<PUBLIC_HOSTNAME>` and sign in. Requests to the bare IP
address or any other name are refused.

## 6. Point Google Cloud Pub/Sub at the server

Update the Gmail push subscription to the new endpoint, with the same URL
as audience (this matches the `PUBSUB_PUSH_AUDIENCE` that Compose derives):

```bash
gcloud pubsub subscriptions modify-push-config <SUBSCRIPTION> \
  --push-endpoint="https://<PUBLIC_HOSTNAME>/api/integrations/gmail/webhook/" \
  --push-auth-service-account="<PUBSUB_PUSH_SERVICE_ACCOUNT>" \
  --push-auth-token-audience="https://<PUBLIC_HOSTNAME>/api/integrations/gmail/webhook/"
```

Do this only once the server is live: until then the existing ngrok endpoint
keeps working for local development. Gmail Watch still needs renewing every 7 days, and while the OAuth app is in
testing the refresh token expires weekly (see README, Known Limitations).

## TLS certificates

Standard Let's Encrypt certificates (90 days) for `PUBLIC_HOSTNAME`, issued
and renewed with the HTTP-01 challenge over port 80. DuckDNS is only DNS: no
DuckDNS token or API is used.

- **Issuance:** `scripts/issue-cert.sh` runs `certbot certonly --webroot
  -d $PUBLIC_HOSTNAME --cert-name fieldops`. Nginx serves the challenge
  files from a shared volume. Before requesting, the script stops if the
  hostname does not resolve to this server, because failed attempts count
  against Let's Encrypt's rate limits. `./scripts/issue-cert.sh --staging`
  tests without touching the production limits (the browser will not trust
  that certificate; run `./scripts/issue-cert.sh --force` afterwards for a
  real one). `LETSENCRYPT_EMAIL` in `.env` is optional.
- **Renewal:** the `certbot` service runs `certbot renew` every 12 hours and
  renews about 30 days before expiry. Nginx reloads every 12 hours and picks
  up the renewed files. No cron job is needed on the host.
- **Renew by hand:** `./scripts/renew-cert.sh`.
- **Check:**

  ```bash
  docker compose -f docker-compose.prod.yml run --rm --entrypoint certbot certbot certificates
  echo | openssl s_client -connect <PUBLIC_HOSTNAME>:443 -servername <PUBLIC_HOSTNAME> 2>/dev/null | openssl x509 -noout -dates -ext subjectAltName
  ```

- **New hostname:** update `PUBLIC_HOSTNAME` in `.env`, run
  `./scripts/deploy.sh`, then `./scripts/issue-cert.sh --force`, then update
  the Pub/Sub endpoint (step 6).
- **New Elastic IP:** update the address in DuckDNS; nothing on the server
  changes.

Certificates live in the `letsencrypt` volume and survive container
rebuilds.

## Updating

```bash
git pull
./scripts/deploy.sh
```

Migrations run automatically when the backend starts.

## Operations

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f backend worker nginx
docker compose -f docker-compose.prod.yml restart worker
```

Data lives in named volumes (Compose project `field-ops-prod`):
`postgres_data` (database), `media_data` (report PDFs), `letsencrypt`
(certificates), `static_data` and `certbot_www` (rebuilt automatically).
Back up the first two, for example:

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > field_ops_$(date +%F).sql
docker run --rm -v field-ops-prod_media_data:/media -v "$PWD":/backup alpine tar czf /backup/media_$(date +%F).tgz -C /media .
```

Never run `docker compose down -v` on the server: it deletes these volumes.

## Security notes

- Only Nginx is reachable from outside, and it answers only for
  `PUBLIC_HOSTNAME`. PostgreSQL, Redis and Gunicorn publish no ports.
- Django runs with `DEBUG` off, secure cookies, `SECURE_SSL_REDIRECT`,
  HSTS, `CSRF_TRUSTED_ORIGINS` limited to `https://PUBLIC_HOSTNAME`, and
  `NUM_PROXIES = 1` so login throttling sees each client's own address.
  Nginx overwrites `X-Forwarded-For` and `X-Forwarded-Proto`, so clients
  cannot spoof them.
- The backend and worker containers run as a non-root user.
- Gunicorn runs one process with 8 threads: login throttling uses Django's
  in-process cache, and extra processes would each keep their own rate limit.
  Raise `GUNICORN_THREADS` in `.env` for more concurrency.
- Development uses synthetic data only. Don't load company data until
  authorization is obtained.
