from pathlib import Path

import pytest
from django.conf import settings

import service_app.validators
from conftest import make_pdf
from service_app.models import Location, ReportAttachment, ServiceReport

pytestmark = pytest.mark.django_db

REPORTS_URL = "/api/v1/reports/"


def detail_url(report_id):
    return f"{REPORTS_URL}{report_id}/"


def report_payload(location, technician=None, **overrides):
    payload = {
        "location": location.id,
        "received_at": "2026-12-01T09:30:00Z",
        "report_content": "Tested all pull stations.",
    }
    if technician is not None:
        payload["technician"] = technician.id
    payload.update(overrides)
    return payload


# Retrieval


def test_list_reports_newest_first(admin_client, report, other_report):
    response = admin_client.get(REPORTS_URL)

    assert response.status_code == 200
    assert [r["id"] for r in response.data] == [other_report.id, report.id]
    assert set(response.data[0]) == {
        "id",
        "location",
        "technician",
        "sender_email",
        "received_at",
        "report_content",
        "attachments",
    }


def test_retrieve_report_with_attachments(admin_client, report, report_attachment):
    response = admin_client.get(detail_url(report.id))

    assert response.status_code == 200
    assert response.data["sender_email"] == report.sender_email
    assert response.data["attachments"] == [
        {"id": report_attachment.id, "filename": "existing.pdf"}
    ]


def test_attachments_expose_filename_only(admin_client, report, report_attachment):
    response = admin_client.get(detail_url(report.id))
    attachment = response.data["attachments"][0]

    # No storage path or URL until secure retrieval is implemented.
    assert set(attachment) == {"id", "filename"}
    assert "/" not in attachment["filename"]


def test_retrieve_nonexistent_report(admin_client):
    assert admin_client.get(detail_url(999999)).status_code == 404


# Location filtering


def test_filter_reports_by_location(admin_client, location, report, other_report):
    response = admin_client.get(REPORTS_URL, {"location": location.id})

    assert response.status_code == 200
    assert [r["id"] for r in response.data] == [report.id]


def test_filter_by_nonexistent_location_returns_empty(admin_client, report):
    response = admin_client.get(REPORTS_URL, {"location": 999999})

    assert response.status_code == 200
    assert response.data == []


@pytest.mark.parametrize("value", ["abc", "1;DROP", "-1", ""])
def test_filter_by_invalid_location(admin_client, report, value):
    response = admin_client.get(REPORTS_URL, {"location": value})

    assert response.status_code == 400


# Creation


def test_create_report_defaults_sender_to_technician_email(
    admin_client, location, technician
):
    response = admin_client.post(
        REPORTS_URL, report_payload(location, technician), format="json"
    )

    assert response.status_code == 201
    created = ServiceReport.objects.get(pk=response.data["id"])
    assert created.sender_email == technician.email
    assert created.technician == technician
    assert created.location == location
    assert created.received_at.isoformat() == "2026-12-01T09:30:00+00:00"


def test_create_report_with_explicit_sender_email(admin_client, location, technician):
    response = admin_client.post(
        REPORTS_URL,
        report_payload(location, technician, sender_email="original@example.com"),
        format="json",
    )

    assert response.status_code == 201
    assert response.data["sender_email"] == "original@example.com"


def test_create_report_without_technician(admin_client, location):
    response = admin_client.post(
        REPORTS_URL,
        report_payload(location, sender_email="former.tech@example.com"),
        format="json",
    )

    assert response.status_code == 201
    assert response.data["technician"] is None


def test_create_report_requires_sender_or_technician(admin_client, location):
    response = admin_client.post(REPORTS_URL, report_payload(location), format="json")

    assert response.status_code == 400
    assert "sender_email" in response.data
    assert not ServiceReport.objects.exists()


def test_create_report_for_inactive_technician(
    admin_client, location, inactive_technician
):
    response = admin_client.post(
        REPORTS_URL, report_payload(location, inactive_technician), format="json"
    )

    assert response.status_code == 201


def test_create_report_admin_cannot_be_technician(admin_client, location, admin_user):
    response = admin_client.post(
        REPORTS_URL, report_payload(location, admin_user), format="json"
    )

    assert response.status_code == 400
    assert "technician" in response.data


def test_create_report_nonexistent_technician(admin_client, location):
    payload = report_payload(location)
    payload["technician"] = 999999

    response = admin_client.post(REPORTS_URL, payload, format="json")

    assert response.status_code == 400
    assert "technician" in response.data


def test_create_report_nonexistent_location(admin_client, location, technician):
    payload = report_payload(location, technician)
    payload["location"] = 999999

    response = admin_client.post(REPORTS_URL, payload, format="json")

    assert response.status_code == 400
    assert "location" in response.data


@pytest.mark.parametrize("missing", ["location", "received_at", "report_content"])
def test_create_report_missing_field(admin_client, location, technician, missing):
    payload = report_payload(location, technician)
    del payload[missing]

    response = admin_client.post(REPORTS_URL, payload, format="json")

    assert response.status_code == 400
    assert missing in response.data


@pytest.mark.parametrize(
    "field, value",
    [("received_at", "not-a-date"), ("sender_email", "not-an-email")],
)
def test_create_report_invalid_field(admin_client, location, technician, field, value):
    payload = report_payload(location, technician, **{field: value})

    response = admin_client.post(REPORTS_URL, payload, format="json")

    assert response.status_code == 400
    assert field in response.data


# Attachments


def test_create_report_with_multiple_pdf_attachments(admin_client, location, technician):
    payload = report_payload(location, technician)
    payload["attachment_files"] = [make_pdf("panel.pdf"), make_pdf("devices.pdf")]

    response = admin_client.post(REPORTS_URL, payload, format="multipart")

    assert response.status_code == 201
    filenames = sorted(a["filename"] for a in response.data["attachments"])
    assert filenames == ["devices.pdf", "panel.pdf"]
    assert "attachment_files" not in response.data

    report = ServiceReport.objects.get(pk=response.data["id"])
    assert report.attachments.count() == 2
    media_root = Path(settings.MEDIA_ROOT).resolve()
    for attachment in report.attachments.all():
        path = Path(attachment.file.path).resolve()
        assert path.is_file()
        assert media_root in path.parents


def test_create_report_rejects_non_pdf_extension(admin_client, location, technician):
    payload = report_payload(location, technician)
    payload["attachment_files"] = [make_pdf("notes.txt")]

    response = admin_client.post(REPORTS_URL, payload, format="multipart")

    assert response.status_code == 400
    assert "attachment_files" in response.data
    assert not ServiceReport.objects.exists()


def test_create_report_rejects_fake_pdf(admin_client, location, technician):
    payload = report_payload(location, technician)
    payload["attachment_files"] = [make_pdf("fake.pdf", b"MZ\x90\x00 not a pdf")]

    response = admin_client.post(REPORTS_URL, payload, format="multipart")

    assert response.status_code == 400
    assert not ServiceReport.objects.exists()


def test_create_report_rejects_oversized_attachment(
    admin_client, location, technician, monkeypatch
):
    monkeypatch.setattr(service_app.validators, "MAX_ATTACHMENT_SIZE", 10)
    payload = report_payload(location, technician)
    payload["attachment_files"] = [make_pdf("big.pdf", b"%PDF-" + b"0" * 100)]

    response = admin_client.post(REPORTS_URL, payload, format="multipart")

    assert response.status_code == 400
    assert not ServiceReport.objects.exists()


def test_attachment_size_limit_is_10_mb():
    assert service_app.validators.MAX_ATTACHMENT_SIZE == 10 * 1024 * 1024


def test_one_invalid_attachment_rejects_whole_request(
    admin_client, location, technician
):
    payload = report_payload(location, technician)
    payload["attachment_files"] = [make_pdf("good.pdf"), make_pdf("bad.exe")]

    response = admin_client.post(REPORTS_URL, payload, format="multipart")

    assert response.status_code == 400
    assert not ServiceReport.objects.exists()
    assert not ReportAttachment.objects.exists()


def test_update_report_appends_attachments(admin_client, report, report_attachment):
    response = admin_client.patch(
        detail_url(report.id),
        {"attachment_files": [make_pdf("followup.pdf")]},
        format="multipart",
    )

    assert response.status_code == 200
    assert report.attachments.count() == 2
    filenames = sorted(a["filename"] for a in response.data["attachments"])
    assert filenames == ["existing.pdf", "followup.pdf"]


# Updates


def test_update_report(admin_client, report, other_location):
    response = admin_client.patch(
        detail_url(report.id),
        {"report_content": "Corrected notes.", "location": other_location.id},
        format="json",
    )

    assert response.status_code == 200
    report.refresh_from_db()
    assert report.report_content == "Corrected notes."
    assert report.location == other_location


def test_update_report_invalid_data(admin_client, report, admin_user):
    response = admin_client.patch(
        detail_url(report.id), {"technician": admin_user.id}, format="json"
    )

    assert response.status_code == 400
    report.refresh_from_db()
    assert report.technician.is_staff is False


def test_update_nonexistent_report(admin_client):
    response = admin_client.patch(detail_url(999999), {"report_content": "x"}, format="json")

    assert response.status_code == 404


def test_put_not_allowed(admin_client, report, location, technician):
    response = admin_client.put(
        detail_url(report.id), report_payload(location, technician), format="json"
    )

    assert response.status_code == 405


def test_sender_email_preserved_when_technician_email_changes(
    admin_client, report, technician
):
    admin_client.patch(
        f"/api/v1/users/{technician.id}/", {"email": "changed@example.com"}, format="json"
    )

    report.refresh_from_db()
    technician.refresh_from_db()
    assert technician.email == "changed@example.com"
    assert report.sender_email == "tech@example.com"


# Deletion


def test_delete_report_removes_attachments(
    admin_client, report, report_attachment, django_capture_on_commit_callbacks
):
    file_path = Path(report_attachment.file.path)
    assert file_path.is_file()

    with django_capture_on_commit_callbacks(execute=True):
        response = admin_client.delete(detail_url(report.id))

    assert response.status_code == 204
    assert not ServiceReport.objects.filter(pk=report.pk).exists()
    assert not ReportAttachment.objects.filter(pk=report_attachment.pk).exists()
    assert not file_path.exists()


def test_delete_report_keeps_location(admin_client, report, location):
    admin_client.delete(detail_url(report.id))

    assert Location.objects.filter(pk=location.pk).exists()


def test_delete_nonexistent_report(admin_client):
    assert admin_client.delete(detail_url(999999)).status_code == 404


# Technicians are restricted until assignment-based authorization exists.


def test_technician_cannot_list_reports(tech_client, report):
    assert tech_client.get(REPORTS_URL).status_code == 403


def test_technician_cannot_filter_reports_by_location(tech_client, location, report):
    assert tech_client.get(REPORTS_URL, {"location": location.id}).status_code == 403


def test_technician_cannot_retrieve_own_report(tech_client, report):
    assert tech_client.get(detail_url(report.id)).status_code == 403


def test_technician_cannot_retrieve_other_report(tech_client, other_report):
    assert tech_client.get(detail_url(other_report.id)).status_code == 403


def test_technician_cannot_create_report(tech_client, location, technician):
    response = tech_client.post(
        REPORTS_URL, report_payload(location, technician), format="json"
    )

    assert response.status_code == 403
    assert not ServiceReport.objects.exists()


def test_technician_cannot_update_report(tech_client, report):
    response = tech_client.patch(
        detail_url(report.id), {"report_content": "tampered"}, format="json"
    )

    assert response.status_code == 403
    report.refresh_from_db()
    assert report.report_content == "Annual inspection completed."


def test_technician_cannot_delete_report(tech_client, report):
    assert tech_client.delete(detail_url(report.id)).status_code == 403
    assert ServiceReport.objects.filter(pk=report.pk).exists()


# Authentication


@pytest.mark.parametrize(
    "method, url_kind",
    [
        ("get", "list"),
        ("post", "list"),
        ("get", "detail"),
        ("patch", "detail"),
        ("delete", "detail"),
    ],
)
def test_reports_require_token(api_client, report, method, url_kind):
    url = REPORTS_URL if url_kind == "list" else detail_url(report.id)

    assert getattr(api_client, method)(url).status_code == 401


def test_reports_invalid_token(invalid_token_client, db):
    assert invalid_token_client.get(REPORTS_URL).status_code == 401


def test_reports_inactive_account_token(client_for, inactive_technician):
    assert client_for(inactive_technician).get(REPORTS_URL).status_code == 401
