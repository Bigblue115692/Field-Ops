# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Field Ops is an internal app for fire alarm service technicians and office admins: it ingests service reports emailed to a Field Ops mailbox, stores them by service location, and sends technicians secure links to a job site's service history. The specs were written for Microsoft Graph (Outlook Mail and Calendar); the implementation currently uses Gmail (Gmail API + Google Cloud Pub/Sub) and on-demand distribution from the admin dashboard. Development uses synthetic data only.

`backend/CLAUDE.md` is the detailed spec (roles, permissions, API standards, security, testing requirements, development rules). Read it before any backend work. Treat it as binding: the project owner makes architecture decisions, and new endpoints, models, or dependencies need approval first.

## Repository layout

- `backend/`: Django 6.1 + DRF project.
- `frontend/`: React + Vite + Tailwind SPA (dev server on port 5173, proxies `/api` to the backend). See `frontend/CLAUDE.md`.
- `nginx/`: production web server image (`Dockerfile` builds the React app; `default.conf` serves it, terminates TLS and proxies `/api/` and `/admin/` to Gunicorn; `tls-link.sh` switches between a bootstrap self-signed certificate and the Let's Encrypt one).
- `docker-compose.prod.yml`, `backend/Dockerfile.prod`, `backend/gunicorn.conf.py`, `scripts/` (`deploy.sh`, `issue-cert.sh`, `renew-cert.sh`), `.env.production.example`: production deployment to AWS EC2, documented in `DEPLOYMENT.md`. Everything environment-specific comes from `.env`; `PUBLIC_HOSTNAME` (a DuckDNS name pointing at the Elastic IP) derives the Nginx server name, allowed host, CSRF origin, app URL, Pub/Sub audience and the Let's Encrypt certificate.
- `prompts/`: dated task prompts from the project owner, kept local (gitignored; only the five 12_10 prompts are in git). The latest one describes the current task scope. Never commit new files there.
- `docker-compose.yml`: services `backend` (port 8000, `./backend` bind-mounted to `/app`), `worker` (Celery, same image and bind mount; restart it after changing task code), `frontend` (port 5173, `./frontend` bind-mounted), `db` (postgres:16, `postgres_data` volume), and `redis` (redis:7-alpine). `backend`, `worker` and `db` read the root `.env`, which you create from `.env.example`; `frontend` needs no secrets.

## Commands

Run these from the repo root. Run Django commands inside the container, not in a local venv. `settings.py` requires `DJANGO_SECRET_KEY` and the `POSTGRES_*` variables (`os.environ[...]`), so the project fails to start without them. `DJANGO_DEBUG` (defaults to off) and `DJANGO_ALLOWED_HOSTS` are optional. See `.env.example`. Never read or edit `.env` (denied in `.claude/settings.json`).

```bash
docker compose up -d --build
docker compose exec backend python manage.py makemigrations
docker compose exec backend python manage.py migrate
docker compose exec backend pytest                                       # all tests
docker compose exec backend pytest tests/test_reports.py                 # one file
docker compose exec backend pytest tests/test_auth.py::test_login_is_rate_limited
```

The development backend container runs `manage.py runserver`. Production (`docker-compose.prod.yml`) runs Gunicorn behind Nginx with a Let's Encrypt certificate for `PUBLIC_HOSTNAME`; see `DEPLOYMENT.md`. Settings stay development-safe by default; `DJANGO_BEHIND_HTTPS_PROXY=True` (set only by the production Compose file) enables secure cookies, SSL redirect, HSTS, `SECURE_PROXY_SSL_HEADER` and DRF `NUM_PROXIES = 1`.

Do not delete the `postgres_data` volume or existing migrations without approval.

Tests use pytest and pytest-django (`backend/pytest.ini`, `backend/tests/`, fixtures in `tests/conftest.py`). Do not run the pytest suite yourself unless asked: the owner runs it to verify the work. The empty per-app `tests.py` stubs are not collected.

## Backend architecture

- `config_proj/`: settings and root URLconf. Its `urls.py` routes `admin/` and includes `users_app.urls` and `service_app.urls` under `/api/v1/`.
- `users_app/`: custom `User(AbstractUser)` with a unique `email`. Login is by email; `username` is kept equal to `email`. Office Admin = `is_staff=True`, Technician = `is_staff=False` (`users_app/permissions.py: IsOfficeAdmin`). `first_name`/`last_name` are unused.
- `service_app/`: `Location`; `ServiceReport` (FK to `Location` with `PROTECT`, FK to technician with `SET_NULL`, `sender_email` snapshot, `received_at` datetime, `report_content`); `ReportAttachment` (many per report, PDF ≤ 10 MB, stored privately under `MEDIA_ROOT = backend/media/`, served only through the authenticated attachment endpoint); `LocationAssignment` (technician ↔ location, unique pair, email delivery status). `ServiceReport.gmail_message_id` (unique, nullable) prevents duplicate email ingestion. The full schema is in `backend/CLAUDE.md` section 4; `database_schema.png` is outdated.
- `integrations_app/`: Gmail integration (the specs still say Microsoft Graph). `authentication.py` verifies Pub/Sub push OIDC tokens; `gmail.py` has the webhook handler, `get_access_token()` (OAuth refresh-token grant, cached), `retrieve_latest_email()` and `send_email()`; `ingestion.py` turns an email into a `ServiceReport` (DMARC-authenticated active technician, location parsed from the subject, PDF validation, one report per Gmail message ID); `distribution.py` builds and sends the service history email; `gemini.py` is the Gemini client (`generate_text`, `GeminiError` with `retryable`); `summaries.py` builds the AI service history summary (prompt, report fingerprint, Redis cache and lock) and `tasks.py` holds the Celery task that generates it. The summary is read-only: it never changes reports or attachments, and it is cached only in Redis (`CACHES["summaries"]`; `default` stays in-process). The webhook is `POST /api/integrations/gmail/webhook/`.

DRF defaults are `TokenAuthentication` and `IsAuthenticated` globally. The API has the 18 original operations (auth/account 4, user management 4, locations 5, service reports 5) plus three approved endpoints: `POST /api/v1/assignments/` (admin assigns a technician to a location and emails the service history link), `GET /api/v1/reports/<id>/attachments/<attachment_id>/` (streams a PDF), and `GET /api/v1/locations/<id>/summary/` (AI summary: 200 ready/empty, 202 pending while the worker generates it, 503 failed; throttled at 30/minute). The source of truth for endpoint paths, methods, and responsibilities is the PNG specs inside each app (`users_app/user_authentication_apis.png`, `users_app/user_management_apis.png`, `service_app/location_apis.png`, `service_app/service_reports_apis.png`).

Technicians may log in, log out, and use `/users/me/` (GET, and PATCH for a password change). A `service.LocationAssignment` additionally lets a technician read, never write, that one location: `GET /locations/<id>/` and its `summary/`, `GET /reports/?location=<id>`, `GET /reports/<id>/` and its attachments (`service_app/permissions.py: IsOfficeAdminOrAssignedTechnician`). Anything unassigned or nonexistent returns 403. Login is throttled at 5/minute (`DEFAULT_THROTTLE_RATES["login"]`, in-process cache).

## App labels differ from package names

The packages are `config_proj/`, `users_app/`, `service_app/`, and `integrations_app/`. Each AppConfig sets `name = '<pkg>_app'` but keeps the original `label = 'users'`, `'service'`, or `'integrations'`. Django therefore refers to these apps by label: `AUTH_USER_MODEL = 'users.User'`, migration dependencies such as `('service', '0001_initial')`, FK strings such as `'service.location'`, database table names (`users_user`, `service_location`), and the app arguments to `makemigrations`/`migrate`/`showmigrations` (e.g. `makemigrations service`). Python imports use the package names (`from service_app.models import Location`). Don't change the labels, because that would break the existing migrations and data.

## Current status (2026-12-16)

Verified end-to-end with real services: Pub/Sub webhook delivery through ngrok, Gmail retrieval and report ingestion, and service history distribution (real Gmail send, PostgreSQL assignment record, technician sign-in through the emailed link, PDF access, refusal of unassigned locations). Backend 453 tests (including the summary tests) and frontend 67 tests pass (`cd frontend && npm test`).

AI service history summaries (Gemini via a Celery worker, cached in Redis) are implemented; the free Gemini tier allows only about 20 requests per model per day.

Remaining work: assignment listing/revocation in the UI; Outlook Calendar automation; handling several emails per notification and background processing (Pub/Sub waits only ~10 s); retrying rejected emails; Redis caching; Postgres healthcheck in the development Compose file (production has one); running the prepared AWS deployment (`DEPLOYMENT.md`) and further production hardening. Operational: Gmail Watch must be renewed every 7 days, and the OAuth refresh token expires weekly while the OAuth app is in testing.
