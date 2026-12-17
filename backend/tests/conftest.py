from datetime import datetime, timezone

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache, caches
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from service_app.models import Location, ReportAttachment, ServiceReport

User = get_user_model()

PASSWORD = "Str0ng-Test-Passw0rd!"
PDF_BYTES = b"%PDF-1.4\n% synthetic test document\n%%EOF\n"


def pytest_configure(config):
    # AI summaries use an in-process cache instead of the real Redis. Set
    # once for the session: changing CACHES per test rebuilds the cache
    # objects, which breaks tests that monkeypatch the cache.
    from django.conf import settings

    settings.CACHES = {
        "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"},
        "summaries": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "summaries"},
    }


@pytest.fixture(autouse=True)
def isolate_media_and_cache(settings, tmp_path):
    # Keep uploads out of the real media folder, reset login throttling and
    # cached summaries, and blank the Gemini key so no test can call the
    # real API.
    settings.MEDIA_ROOT = tmp_path / "media"
    settings.GEMINI_API_KEY = ""
    cache.clear()
    caches["summaries"].clear()
    yield
    cache.clear()
    caches["summaries"].clear()


def make_pdf(name="report.pdf", content=PDF_BYTES):
    return SimpleUploadedFile(name, content, content_type="application/pdf")


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def client_for():
    """Return an API client authenticated with the given user's token."""

    def make(user):
        client = APIClient()
        token, _ = Token.objects.get_or_create(user=user)
        client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        return client

    return make


@pytest.fixture
def invalid_token_client():
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION="Token not-a-real-token")
    return client


def create_account(email, **extra):
    return User.objects.create_user(
        username=email, email=email, password=PASSWORD, **extra
    )


@pytest.fixture
def admin_user(db):
    return create_account("admin@example.com", is_staff=True)


@pytest.fixture
def technician(db):
    return create_account("tech@example.com")


@pytest.fixture
def other_technician(db):
    return create_account("other.tech@example.com")


@pytest.fixture
def inactive_technician(db):
    return create_account("inactive.tech@example.com", is_active=False)


@pytest.fixture
def admin_client(client_for, admin_user):
    return client_for(admin_user)


@pytest.fixture
def tech_client(client_for, technician):
    return client_for(technician)


@pytest.fixture
def location(db):
    return Location.objects.create(
        street_address="100 Main St", city="Springfield", state="IL", zip_code="62701"
    )


@pytest.fixture
def other_location(db):
    return Location.objects.create(
        street_address="200 Oak Ave", city="Shelbyville", state="IL", zip_code="62565"
    )


@pytest.fixture
def report(location, technician):
    return ServiceReport.objects.create(
        location=location,
        technician=technician,
        sender_email=technician.email,
        received_at=datetime(2026, 11, 1, 9, 30, tzinfo=timezone.utc),
        report_content="Annual inspection completed.",
    )


@pytest.fixture
def other_report(other_location, other_technician):
    return ServiceReport.objects.create(
        location=other_location,
        technician=other_technician,
        sender_email=other_technician.email,
        received_at=datetime(2026, 11, 15, 14, 0, tzinfo=timezone.utc),
        report_content="Replaced smoke detector.",
    )


@pytest.fixture
def report_attachment(report):
    return ReportAttachment.objects.create(report=report, file=make_pdf("existing.pdf"))
