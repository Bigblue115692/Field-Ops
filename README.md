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
  reports submitted through Outlook.
- **Data Retrieval:** Centralize historical service reports
  by service location.
- **Data Distribution:** Automatically attach secure service
  history links to Outlook Calendar job assignments.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Python, Django, Django REST Framework |
| Database | PostgreSQL, Psycopg3 |
| Caching | Redis |
| External APIs | Microsoft Graph Mail and Calendar |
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

## Internal REST API

The application contains 18 planned REST API operations:

| Category | Operations |
|---|---:|
| Authentication and account management | 4 |
| User management | 4 |
| Location management | 5 |
| Service report management | 5 |

All internal endpoints use the `/api/v1/` prefix.

## External API Integrations

### Microsoft Graph Mail API

Monitors incoming mailbox notifications, retrieves service
reports submitted by authorized technicians, and stores
processed reports in PostgreSQL.

### Microsoft Graph Calendar API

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
- Protected service report attachments.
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

Run backend tests (pytest with pytest-django):

```bash
docker compose exec backend pytest
```

Backend development server:

http://localhost:8000

## Development Status

- [x] High-level architecture
- [x] Database modeling
- [x] Backend containerization
- [x] PostgreSQL configuration and migrations
- [x] Internal REST API design
- [x] Authentication and authorization (internal APIs)
- [x] REST API implementation (pending test verification)
- [ ] Microsoft Graph integrations
- [ ] Redis caching
- [ ] Frontend development
- [ ] Security and integration testing
- [ ] AWS deployment with HTTPS

## Deployment

Production URL: Pending

Demonstration video: Pending