# Field Ops

## Project Overview

Field Ops is an internal full-stack application designed to
improve operational efficiency for fire alarm service
technicians and office administrative staff.

## Business Problem

Technicians do not always receive complete historical service
information before arriving at a job site. Office staff must
manually retrieve and distribute relevant service reports,
creating unnecessary administrative work and inefficiencies.

## Proposed Solution

Field Ops addresses three core objectives:

- **Data Storage:** Automatically collect and store service
  reports that technicians email to the Field Ops mailbox.
- **Data Retrieval:** Centralize historical service reports
  by service location.
- **Data Distribution:** Send a technician a secure link to a
  job site's complete service history.

The original design targets Microsoft Graph (Outlook Mail and
Calendar). The current implementation uses a dedicated Gmail
mailbox (Gmail API + Google Cloud Pub/Sub) and on-demand
distribution from the admin dashboard; Outlook Calendar
automation remains future work.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Python, Django, Django REST Framework |
| Database | PostgreSQL, Psycopg3 |
| Caching | Redis |
| External APIs | Gmail API, Google Cloud Pub/Sub (Microsoft Graph planned) |
| Infrastructure | Docker, Docker Compose |
| Web Server | Nginx, Gunicorn |
| Deployment | AWS EC2, HTTPS |

## Backend Architecture

| Application | Responsibility |
|---|---|
| config | Global configuration and routing |
| users | Authentication, authorization, account management |
| service | Location and service report management |
| integrations | External API integration and automation |

## Database Models

- **User:** Represents authorized technicians and office staff.
  Users log in with their email address and password.
- **Location:** Represents a physical service location.
- **ServiceReport:** Represents one service history entry for a
  location: the original sender's email address, the date and
  time received, the email body, and an optional technician.
- **ReportAttachment:** A PDF attachment belonging to a service
  report, stored in private file storage.
- **LocationAssignment:** Grants one technician read-only access
  to one location's service history (unique per pair), with the
  delivery status of the service history email.

`ServiceReport.gmail_message_id` (unique) ensures each email
becomes at most one service report.

## Internal REST API

The application contains the 18 original REST API operations:

| Category | Operations |
|---|---:|
| Authentication and account management | 4 |
| User management | 4 |
| Location management | 5 |
| Service report management | 5 |

Phase 2 added two approved endpoints:

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/assignments/` | Admin assigns a technician to a location and emails the service history link |
| `GET /api/v1/reports/<id>/attachments/<attachment_id>/` | Streams a PDF to an admin or an assigned technician |

All internal endpoints use the `/api/v1/` prefix. The Gmail
webhook is `POST /api/integrations/gmail/webhook/`.

## External API Integrations

### Gmail ingestion (implemented)

1. Gmail Watch publishes mailbox changes to a Pub/Sub topic.
2. Pub/Sub pushes to the webhook with a Google-signed OIDC token,
   which is verified (signature, issuer, audience, expiry and
   service account).
3. The backend obtains a Gmail access token from the OAuth refresh
   token (cached) and retrieves the newest inbox email with its
   PDF attachments.
4. The email is accepted only if Gmail's own Authentication-Results
   header shows DMARC pass for the From domain and the sender is a
   registered, active technician.
5. The location is parsed from the subject
   (`Service Report - 123 Main St, Springfield, IL 62701`) and
   matched or created; PDFs are validated; the report and its
   attachments are saved in one transaction, once per Gmail
   message.

### Service history distribution (implemented)

An Office Admin selects a technician and a job site in the
dashboard's "Send Service History" section. The backend records
the assignment and sends the technician an email through the
Gmail API containing the address and a link to
`/service-history?location=<id>`. After signing in, the technician
can read that location's reports and PDFs, and nothing else.

### Microsoft Graph Calendar API (planned)

Monitors job assignments, identifies the associated service
location, and attaches a secure link to historical service
reports within the calendar event.

## Security

- Private, admin-controlled account registration.
- Token-based authentication.
- Role-based and record-level authorization.
- Technician and Office Admin roles.
- Account deactivation and token revocation.
- Environment-based secret management.
- Protected service report attachments (authenticated download
  only; no public media URL).
- Assignment-based read-only technician access.
- Verified Pub/Sub push tokens and DMARC-authenticated senders.
- HTTPS in production.

Development uses synthetic data until company authorization
is obtained.

## Local Development

Prerequisites:

- Docker
- Docker Compose

Create a `.env` file using `.env.example` as a template.

Build and start the containers:

```bash
docker compose up -d --build
```

Apply database migrations:

```bash
docker compose exec backend python manage.py migrate
```

Run the test suites:

```bash
docker compose exec backend pytest      # backend (pytest + pytest-django)
cd frontend && npm test                 # frontend (Vitest + Testing Library)
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000

Gmail ingestion and distribution also need the Gmail OAuth client
and refresh token (scopes `gmail.readonly` and `gmail.send`), the
Pub/Sub push settings, and a public HTTPS tunnel to the webhook;
see `.env.example`.

## Development Status

- [x] High-level architecture
- [x] Database modeling
- [x] Backend containerization
- [x] PostgreSQL configuration and migrations
- [x] Internal REST API design
- [x] Authentication and authorization (internal APIs)
- [x] REST API implementation (backend: 398 passing tests)
- [x] Frontend: login, admin dashboard, technician service
      history (frontend: 59 passing tests)
- [x] Gmail ingestion via Pub/Sub, verified with real Gmail
      delivery
- [x] Service history distribution, verified end-to-end with a
      real email, technician sign-in and PDF access
- [ ] Assignment listing and revocation
- [ ] Outlook Calendar automation (Microsoft Graph)
- [ ] Redis caching
- [ ] Full security review and production hardening
- [x] Production configuration (Gunicorn, Nginx, Let's Encrypt
      certificate for a DuckDNS hostname, Docker Compose); see `DEPLOYMENT.md`
- [ ] AWS deployment with HTTPS

## Known Limitations

- Each Pub/Sub notification processes only the newest inbox
  email; concurrent emails and background processing are not
  handled yet.
- Rejected emails are logged but not retried automatically.
- Gmail Watch expires after 7 days and must be renewed; while the
  OAuth app is in testing, the refresh token also expires weekly.
- Service history links use `FIELD_OPS_APP_URL`
  (`http://localhost:5173` by default), so they only work locally
  until the app is deployed.

## Deployment

Step-by-step instructions: [DEPLOYMENT.md](DEPLOYMENT.md).

Production URL: Pending

Demonstration video: Pending