# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Field Ops is an internal app for fire alarm service technicians and office admins: it ingests service reports emailed through Outlook (Microsoft Graph Mail), stores them by service location, and attaches secure service-history links to Outlook Calendar job assignments (Microsoft Graph Calendar). Development uses synthetic data only.

`backend/CLAUDE.md` is the detailed spec (roles, permissions, API standards, security, testing requirements, development rules). Read it before any backend work. Treat it as binding: the project owner makes architecture decisions, and new endpoints, models, or dependencies need approval first.

## Repository layout

- `backend/`: Django 6.1 + DRF project. This is the only part that has code so far.
- `frontend/`, `nginx/`: placeholders. `frontend/Dockerfile` and `nginx/default.conf` are empty files. The planned frontend is React + Vite + Tailwind.
- `prompts/`: dated task prompts from the project owner. The latest one describes the current task scope.
- `docker-compose.yml`: services `backend` (port 8000, `./backend` bind-mounted to `/app`), `db` (postgres:16, `postgres_data` volume), and `redis` (redis:7-alpine). All of them read the root `.env`, which you create from `.env.example`.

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

The backend container runs `manage.py runserver`. Gunicorn and Nginx are for the later deployment phase, which is out of scope until the owner authorizes it.

Do not delete the `postgres_data` volume or existing migrations without approval.

Tests use pytest and pytest-django (`backend/pytest.ini`, `backend/tests/`, fixtures in `tests/conftest.py`). Do not run the pytest suite yourself unless asked: the owner runs it to verify the work. The empty per-app `tests.py` stubs are not collected.

## Backend architecture

- `config_proj/`: settings and root URLconf. Its `urls.py` routes `admin/` and includes `users_app.urls` and `service_app.urls` under `/api/v1/`.
- `users_app/`: custom `User(AbstractUser)` with a unique `email`. Login is by email; `username` is kept equal to `email`. Office Admin = `is_staff=True`, Technician = `is_staff=False` (`users_app/permissions.py: IsOfficeAdmin`). `first_name`/`last_name` are unused.
- `service_app/`: `Location`; `ServiceReport` (FK to `Location` with `PROTECT`, FK to technician with `SET_NULL`, `sender_email` snapshot, `received_at` datetime, `report_content`); `ReportAttachment` (many per report, PDF ≤ 10 MB, stored privately under `MEDIA_ROOT = backend/media/`, which no URL serves). The full schema is in `backend/CLAUDE.md` section 4; `database_schema.png` is outdated.
- `integrations_app/`: Graph Mail and Calendar webhooks and automation. It is empty so far, and the current prompt says to leave it alone.

DRF defaults are `TokenAuthentication` and `IsAuthenticated` globally. The API has 18 operations: auth/account 4, user management 4, locations 5, service reports 5. The source of truth for endpoint paths, methods, and responsibilities is the PNG specs inside each app (`users_app/user_authentication_apis.png`, `users_app/user_management_apis.png`, `service_app/location_apis.png`, `service_app/service_reports_apis.png`).

Technicians may only log in, log out, and use `/users/me/` (GET, and PATCH for a password change). All location and report endpoints are admin-only until the Calendar integration adds assignment-based access to a per-job service history page. Login is throttled at 5/minute (`DEFAULT_THROTTLE_RATES["login"]`, in-process cache).

## App labels differ from package names

The packages are `config_proj/`, `users_app/`, `service_app/`, and `integrations_app/`. Each AppConfig sets `name = '<pkg>_app'` but keeps the original `label = 'users'`, `'service'`, or `'integrations'`. Django therefore refers to these apps by label: `AUTH_USER_MODEL = 'users.User'`, migration dependencies such as `('service', '0001_initial')`, FK strings such as `'service.location'`, database table names (`users_user`, `service_location`), and the app arguments to `makemigrations`/`migrate`/`showmigrations` (e.g. `makemigrations service`). Python imports use the package names (`from service_app.models import Location`). Don't change the labels, because that would break the existing migrations and data.
