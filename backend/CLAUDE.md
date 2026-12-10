# Field Ops — Backend Development

## 1. Project Overview

Field Ops is an internal application designed to improve
the efficiency of fire alarm service technicians and
office administrative staff.

The application has three primary objectives:

- Data Storage: Automatically collect and store service reports.
- Data Retrieval: Provide access to historical service reports
  associated with specific service locations.
- Data Distribution: Automatically provide technicians with
  relevant service history through Outlook Calendar assignments.

The application is private and intended exclusively for
authorized technicians and office administrative staff.

## 2. Technology Stack

- Python 3.12
- Django
- Django REST Framework
- PostgreSQL
- Psycopg3
- Redis
- Requests
- Gunicorn
- Docker
- Docker Compose
- Microsoft Graph Mail API
- Microsoft Graph Calendar API

## 3. Backend Architecture

The backend consists of a project configuration package and three
Django applications. Each AppConfig keeps its original label
(`users`, `service`, `integrations`), so `AUTH_USER_MODEL`, migration
dependencies, and table names use the label while Python imports use
the package name (e.g. `from service_app.models import Location`).

### config_proj/

Responsible for:

- Global Django settings
- Database configuration
- Authentication configuration
- Root URL routing
- Application-wide configuration

### users_app/ (label: users)

Responsible for:

- Authentication
- Authorization
- Account management
- Technician account administration
- Role-based access control

### service_app/ (label: service)

Responsible for:

- Location management
- Service report management
- Data storage
- Data retrieval
- Record-level access control

### integrations_app/ (label: integrations)

Responsible for:

- Microsoft Graph Mail integration
- Microsoft Graph Calendar integration
- Webhook processing
- Automated report ingestion
- Automated service history distribution

## 4. Database Architecture

The application uses a single PostgreSQL database.

The core models are listed below. `database_schema.png` predates
the approved ServiceReport changes (migration
`service/0003_report_sender_received_at_attachments`); this
section is the current reference.

### User (users_app, table users_user)

Django `AbstractUser` with a unique `email`.

- `email`: the account identifier used to log in. `username`
  is kept equal to `email` internally.
- `password`: hashed by Django.
- `is_staff`: True for Office Admins, False for Technicians.
- `is_active`: False for deactivated accounts.
- `first_name` / `last_name`: exist on the model but are unused.

### Location (service_app, table service_location)

- `street_address`, `city`, `state`, `zip_code`

### ServiceReport (service_app, table service_servicereport)

One service history entry, typically one ingested email.

- `location`: FK to Location, `on_delete=PROTECT`.
- `technician`: FK to User, nullable, `on_delete=SET_NULL`.
- `sender_email`: snapshot of the original sender's address.
  It does not change if the technician's registered email
  is later changed by an admin.
- `received_at`: date and time (timezone-aware).
- `report_content`: email body.

### ReportAttachment (service_app, table service_reportattachment)

- `report`: FK to ServiceReport, `on_delete=CASCADE`,
  `related_name="attachments"`.
- `file`: stored under `MEDIA_ROOT/reports/YYYY/MM/`.
  PDF only, 10 MB maximum (`service_app/validators.py`).

`MEDIA_ROOT` is `backend/media/`, persisted on the host through
the bind mount and excluded from git and the Docker image. No
URL serves it; secure attachment retrieval is a later phase.

### Relationships

- One User can be associated with many ServiceReports.
- One Location can be associated with many ServiceReports.
- Each ServiceReport belongs to one Location.
- A ServiceReport may reference one technician.
- One ServiceReport can have many ReportAttachments.

Preserve existing model definitions and relationships
unless a modification is explicitly approved.

## 5. Authentication and Authorization

Use Django REST Framework token authentication.

The application supports two roles:

- Technician
- Office Admin

### Technician

Technicians may:

- Log in and log out.
- Retrieve their own account and change their own password
  (current password required).
- View, read-only, the service history page generated for
  their assigned job through the Outlook Calendar integration,
  after authenticating with their password.

Until the Calendar integration and assignment-based
authorization are implemented, all location and service
report endpoints are restricted to Office Admins.

Technicians may not:

- Create or manage other user accounts.
- Modify their own role, permissions, or email address.
- Browse locations or service reports outside their
  assigned job.
- Create, update, or delete locations through the REST API.
- Create, update, or delete reports through the REST API.
- Access unauthorized company records.

### Office Admin

Office administrators may:

- Log in and log out.
- Retrieve and update their own account.
- Create technician accounts.
- Retrieve technician accounts.
- Update technician accounts.
- Activate or deactivate technician accounts.
- Perform CRUD operations on locations.
- Perform CRUD operations on service reports.

### Account Management Rules

- Public registration is prohibited.
- Technician accounts must be created by an authorized admin.
- Passwords must be hashed using Django's authentication system.
- Deactivated accounts must not authenticate.
- Revoke authentication tokens when accounts are deactivated.
- Preserve historical reports associated with inactive users.
- Never expose password hashes or authentication secrets.
- Prevent privilege escalation through account updates.

## 6. Internal REST API Architecture

All internal REST API endpoints must use the following prefix:

/api/v1/

The approved architecture contains 18 API operations:

- Authentication and account management: 4 operations.
- User management: 4 operations.
- Location management: 5 operations.
- Service report management: 5 operations.

Detailed endpoint specifications are maintained in:

- users_app/user_authentication_apis.png
- users_app/user_management_apis.png
- service_app/location_apis.png
- service_app/service_reports_apis.png

Do not introduce additional endpoints or change approved
endpoint responsibilities without approval.

## 7. REST API Development Standards

- Use Django REST Framework.
- Use serializers for validation and serialization.
- Use the Django ORM for database operations.
- Use appropriate HTTP methods.
- Use appropriate HTTP status codes.
- Return consistent JSON responses.
- Use plural resource names.
- Validate all incoming request data.
- Enforce authorization on the backend.
- Never rely exclusively on frontend access restrictions.
- Apply record-level authorization to both list and detail endpoints.
- Keep views, serializers, permissions, and routing organized.
- Avoid unnecessary abstractions and excessive complexity.

## 8. External API Integration

Microsoft Graph Mail and Calendar integrations must reside
inside the integrations application.

### Mail Integration

Responsible for:

- Receiving mailbox change notifications.
- Retrieving incoming emails and attachments.
- Validating sender identity and technician account status.
- Extracting service location and report information.
- Associating reports with existing locations.
- Creating locations when necessary.
- Storing service reports in PostgreSQL.
- Preventing duplicate report ingestion.

### Calendar Integration

Responsible for:

- Receiving calendar change notifications.
- Retrieving service assignment information.
- Identifying the assigned technician and service location.
- Retrieving relevant historical service information.
- Attaching a secure Field Ops link to the calendar assignment.

Calendar links must not bypass authentication or authorization.

Detailed integration specifications are maintained in:

- integrations_app/outlook_mail_apis.png
- integrations_app/outlook_calendar_apis.png

## 9. Security Requirements

Security is a primary project requirement.

- Follow the principle of least privilege.
- Require authentication by default.
- Enforce role-based access control.
- Enforce record-level authorization.
- Store sensitive configuration in environment variables.
- Never hardcode credentials, API keys, or access tokens.
- Never commit .env files or secrets.
- Validate incoming webhook notifications.
- Do not trust email addresses alone as proof of sender identity.
- Validate uploaded files and attachments.
- Protect service report attachments from unauthorized access.
- Prevent unauthorized database modifications.
- Avoid logging sensitive information.
- Use HTTPS in production.
- Disable Django DEBUG mode in production.
- Use synthetic data during development until company
  authorization is obtained.

The technician-to-location authorization mechanism has not
yet been finalized.

Do not assume that all technicians can access all locations.
Request approval before implementing this authorization model.

## 10. Redis Caching

Redis is available as the backend caching service.

Use Redis where appropriate to reduce redundant external
API requests and improve retrieval efficiency.

Caching must not bypass authorization or expose sensitive
information between users.

Invalidate cached data when relevant records or access
permissions change.

## 11. Docker Development Workflow

The backend, PostgreSQL, and Redis run through Docker Compose.

Execute Docker Compose commands from the project root.

Start containers:

    docker compose up -d --build

Inspect running containers:

    docker compose ps

Generate migrations:

    docker compose exec backend python manage.py makemigrations

Apply migrations:

    docker compose exec backend python manage.py migrate

Run the pytest suite (pytest-django, configured in
`backend/pytest.ini`, tests in `backend/tests/`):

    docker compose exec backend pytest
    docker compose exec backend pytest tests/test_reports.py
    docker compose exec backend pytest tests/test_auth.py::test_login_is_rate_limited

Execute Django management commands inside the backend
container rather than the local virtual environment.

Do not delete database volumes or existing migrations
without explicit approval.

## 12. Testing Requirements

Every implemented API operation must have automated tests.
Tests use pytest and pytest-django and live in `backend/tests/`,
with shared fixtures in `backend/tests/conftest.py`. The project
owner executes the suite manually inside the backend container.

Tests must cover:

- Successful requests.
- Invalid request data.
- Invalid authentication credentials.
- Missing authentication tokens.
- Invalid authentication tokens.
- Inactive accounts.
- Unauthorized role access.
- Unauthorized record access.
- Nonexistent database records.
- Appropriate HTTP status codes.
- Successful database operations.

Security tests must verify that technicians cannot perform
admin-only operations or access unauthorized records.

## 13. Deployment Requirements

The backend will eventually be deployed using:

- AWS EC2
- Docker Compose
- Gunicorn
- Nginx
- HTTPS

The current Django development server is for local
development only.

Do not introduce production deployment changes until
the deployment phase is authorized.

## 14. Claude Code Development Rules

- Review existing source code before implementing changes.
- Follow all project-specific CLAUDE.md files.
- Follow the approved architecture and API specifications.
- Preserve manually implemented project infrastructure.
- Do not redesign the application without approval.
- Do not introduce unnecessary dependencies.
- Do not modify unrelated files.
- Do not introduce additional database models without approval.
- Do not weaken security requirements to make tests pass.
- Implement functionality incrementally.
- Write and execute automated tests.
- Explain significant implementation decisions.
- Report unresolved issues and failed tests.
- Request clarification when requirements are ambiguous.
- Never commit credentials or sensitive company information.

The project owner is responsible for architectural decisions.
Claude Code is responsible for implementing approved
requirements.

## 15. Current Development Status

Completed:

- High-level application architecture.
- Django project initialization.
- Django application creation.
- Core database modeling.
- Backend Dockerfile.
- Backend dependency configuration.
- Docker Compose configuration.
- Environment variable configuration.
- PostgreSQL configuration.
- Database migrations.
- Internal REST API architecture.
- Preliminary role-based authorization design.
- Authentication, account, user management, location, and
  service report APIs (18 operations), with login rate
  limiting, report filtering by location, and PDF attachment
  storage.
- pytest suite for the internal APIs.

Current phase:

- Owner verification of the internal API pytest suite.

Upcoming phases:

- Implement Microsoft Graph integrations, including the
  assignment-based service history page for technicians.
- Implement secure attachment retrieval.
- Implement Redis caching.
- Implement frontend integration.
- Perform security and integration testing.
- Deploy application to AWS with HTTPS.