"""Service history distribution (POST /api/v1/assignments/) and the
assignment-based technician access it grants.

Gmail is faked at integrations_app.distribution.send_email; nothing leaves
the test run. Fixtures come from conftest.py.
"""

import logging

import pytest
from django.contrib.auth import get_user_model

from conftest import make_pdf
from integrations_app.gmail import GmailAPIError, GmailAuthError
from service_app.models import Location, LocationAssignment, ReportAttachment, ServiceReport

User = get_user_model()

ASSIGN_URL = "/api/v1/assignments/"
APP_URL = "https://fieldops.example.test"
PDF_CONTENT = b"%PDF-1.4\n% synthetic test document\n%%EOF\n"


def location_url(pk):
    return f"/api/v1/locations/{pk}/"


def report_url(pk):
    return f"/api/v1/reports/{pk}/"


def attachment_url(report_pk, attachment_pk):
    return f"/api/v1/reports/{report_pk}/attachments/{attachment_pk}/"


@pytest.fixture(autouse=True)
def app_url(settings):
    settings.FIELD_OPS_APP_URL = APP_URL + "/"


@pytest.fixture
def sent(monkeypatch):
    """Fake Gmail send; records (to, subject, body). Set ``.error`` to fail."""

    class Outbox(list):
        error = None

    outbox = Outbox()

    def fake_send(to, subject, body):
        if outbox.error is not None:
            raise outbox.error
        outbox.append((to, subject, body))
        return f"sent-{len(outbox)}"

    monkeypatch.setattr("integrations_app.distribution.send_email", fake_send)
    return outbox


def assign(client, technician, location):
    return client.post(ASSIGN_URL, {"technician": technician.id, "location": location.id}, format="json")


@pytest.fixture
def assignment(technician, location, admin_user):
    return LocationAssignment.objects.create(
        technician=technician, location=location, assigned_by=admin_user, email_status="sent"
    )


# =====================================================================================
# POST /api/v1/assignments/
# =====================================================================================


def test_admin_assigns_and_sends_service_history(admin_client, admin_user, technician, location, sent):
    response = assign(admin_client, technician, location)

    assert response.status_code == 201
    body = response.json()
    assert body["created"] is True
    assert body["email_status"] == "sent"
    assert body["detail"] == "Service history sent to tech@example.com."
    a = LocationAssignment.objects.get()
    assert (a.technician, a.location, a.assigned_by) == (technician, location, admin_user)
    assert a.email_status == "sent" and a.email_sent_at is not None
    assert body["assignment"] == {
        "id": a.id,
        "technician": technician.id,
        "location": location.id,
        "assigned_by": admin_user.id,
        "created_at": body["assignment"]["created_at"],
        "email_status": "sent",
        "email_sent_at": body["assignment"]["email_sent_at"],
    }
    assert len(sent) == 1


def test_email_contains_address_and_link_but_no_report_contents(admin_client, technician, location, report, sent):
    assign(admin_client, technician, location)

    (to, subject, body), = sent
    assert to == "tech@example.com"
    assert subject == "Service history: 100 Main St, Springfield, IL 62701"
    assert "100 Main St, Springfield, IL 62701" in body
    assert f"{APP_URL}/service-history?location={location.id}" in body
    assert report.report_content not in body


def test_reassigning_resends_without_duplicate(admin_client, technician, location, sent):
    assert assign(admin_client, technician, location).status_code == 201
    response = assign(admin_client, technician, location)

    assert response.status_code == 200
    assert response.json()["created"] is False
    assert response.json()["detail"] == (
        "tech@example.com was already assigned; the service history email was sent again."
    )
    assert LocationAssignment.objects.count() == 1
    assert len(sent) == 2


def test_same_technician_can_be_assigned_to_several_locations(
    admin_client, technician, location, other_location, sent
):
    assign(admin_client, technician, location)
    assign(admin_client, technician, other_location)
    assert LocationAssignment.objects.filter(technician=technician).count() == 2


def test_database_blocks_duplicate_assignment(technician, location):
    from django.db import IntegrityError, transaction

    LocationAssignment.objects.create(technician=technician, location=location)
    with pytest.raises(IntegrityError), transaction.atomic():
        LocationAssignment.objects.create(technician=technician, location=location)


@pytest.mark.parametrize("error", [GmailAPIError("Gmail API returned status 403."), GmailAuthError("not configured")])
def test_email_failure_is_reported_not_success(admin_client, technician, location, sent, error):
    sent.error = error

    response = assign(admin_client, technician, location)

    assert response.status_code == 502
    body = response.json()
    assert body["email_status"] == "failed"
    assert body["created"] is True
    assert "was assigned to this location, but the email could not be sent" in body["detail"]
    a = LocationAssignment.objects.get()
    assert a.email_status == "failed" and a.email_sent_at is None


def test_retry_after_failed_email_succeeds(admin_client, technician, location, sent):
    sent.error = GmailAPIError("Gmail API returned status 500.")
    assert assign(admin_client, technician, location).status_code == 502

    sent.error = None
    response = assign(admin_client, technician, location)

    assert response.status_code == 200
    assert response.json()["email_status"] == "sent"
    assert LocationAssignment.objects.get().email_status == "sent"


def test_failed_resend_marks_existing_assignment_failed(admin_client, assignment, technician, location, sent):
    sent.error = GmailAPIError("Gmail API returned status 500.")
    response = assign(admin_client, technician, location)
    assert response.status_code == 502
    assert response.json()["created"] is False
    assignment.refresh_from_db()
    assert assignment.email_status == "failed"


def test_logs_have_ids_but_no_addresses(admin_client, technician, location, sent, caplog):
    with caplog.at_level(logging.INFO, logger="service_app"):
        assign(admin_client, technician, location)
        sent.error = GmailAPIError("Gmail API returned status 500.")
        assign(admin_client, technician, location)

    assert "Service history sent: assignment=" in caplog.text
    assert "Service history email failed: assignment=" in caplog.text
    assert "tech@example.com" not in caplog.text
    assert "Main St" not in caplog.text


# --- Validation ---------------------------------------------------------------------


@pytest.mark.parametrize("payload", [{}, {"technician": 1}, {"location": 1}, {"technician": "x", "location": "y"}])
def test_missing_or_malformed_fields_are_rejected(admin_client, technician, location, sent, payload):
    response = admin_client.post(ASSIGN_URL, payload, format="json")
    assert response.status_code == 400
    assert LocationAssignment.objects.count() == 0
    assert sent == []


def test_nonexistent_technician_and_location_are_rejected(admin_client, sent):
    response = admin_client.post(ASSIGN_URL, {"technician": 9999, "location": 9999}, format="json")
    assert response.status_code == 400
    assert response.json() == {
        "technician": ["Select an active, registered technician."],
        "location": ["Select an existing location."],
    }
    assert sent == []


def test_inactive_technician_is_rejected(admin_client, inactive_technician, location, sent):
    response = assign(admin_client, inactive_technician, location)
    assert response.status_code == 400
    assert "technician" in response.json()
    assert sent == []


def test_admin_account_cannot_be_assigned(admin_client, admin_user, location, sent):
    assert assign(admin_client, admin_user, location).status_code == 400


def test_superuser_cannot_be_assigned(admin_client, location, sent):
    root = User.objects.create_user(username="root@example.com", email="root@example.com", password="x", is_superuser=True)
    assert assign(admin_client, root, location).status_code == 400


# --- Authorization -------------------------------------------------------------------


def test_technician_cannot_assign(tech_client, technician, location, sent):
    assert assign(tech_client, technician, location).status_code == 403
    assert LocationAssignment.objects.count() == 0
    assert sent == []


def test_unauthenticated_and_invalid_token_are_rejected(api_client, invalid_token_client, technician, location, sent):
    assert assign(api_client, technician, location).status_code == 401
    assert assign(invalid_token_client, technician, location).status_code == 401
    assert sent == []


@pytest.mark.parametrize("method", ["get", "put", "patch", "delete"])
def test_only_post_is_allowed(admin_client, method):
    assert getattr(admin_client, method)(ASSIGN_URL).status_code == 405


# =====================================================================================
# Technician access granted by an assignment
# =====================================================================================


@pytest.fixture
def pdf_attachment(report):
    return ReportAttachment.objects.create(report=report, file=make_pdf("panel.pdf", PDF_CONTENT))


@pytest.fixture
def other_attachment(other_report):
    return ReportAttachment.objects.create(report=other_report, file=make_pdf("other.pdf", PDF_CONTENT))


def test_assigned_technician_reads_location(tech_client, assignment, location):
    response = tech_client.get(location_url(location.id))
    assert response.status_code == 200
    assert response.json()["street_address"] == "100 Main St"


def test_assigned_technician_lists_location_history(tech_client, assignment, location, report, other_report, pdf_attachment):
    older = ServiceReport.objects.create(
        location=location, technician=None, sender_email="old@example.com",
        received_at="2025-01-01T00:00:00Z", report_content="Older report.",
    )

    response = tech_client.get("/api/v1/reports/", {"location": location.id})

    assert response.status_code == 200
    data = response.json()
    assert [r["id"] for r in data] == [report.id, older.id]  # newest first; other_report excluded
    assert data[0]["attachments"] == [{"id": pdf_attachment.id, "filename": "panel.pdf"}]


def test_assigned_technician_reads_report_by_any_sender(tech_client, assignment, location, other_technician):
    # History includes reports sent by other technicians at the same location.
    theirs = ServiceReport.objects.create(
        location=location, technician=other_technician, sender_email="other.tech@example.com",
        received_at="2026-10-01T00:00:00Z", report_content="Their report.",
    )
    assert tech_client.get(report_url(theirs.id)).status_code == 200


def test_assigned_technician_downloads_pdf(tech_client, assignment, report, pdf_attachment):
    response = tech_client.get(attachment_url(report.id, pdf_attachment.id))

    assert response.status_code == 200
    assert response["Content-Type"] == "application/pdf"
    assert response["Cache-Control"] == "private, no-store"
    assert 'filename="panel' in response["Content-Disposition"]
    assert b"".join(response.streaming_content) == PDF_CONTENT


def test_technician_cannot_list_locations_even_when_assigned(tech_client, assignment):
    assert tech_client.get("/api/v1/locations/").status_code == 403


def test_technician_cannot_list_reports_without_location_filter(tech_client, assignment, report):
    assert tech_client.get("/api/v1/reports/").status_code == 403


def test_unassigned_location_is_refused(tech_client, assignment, other_location, other_report, other_attachment):
    assert tech_client.get(location_url(other_location.id)).status_code == 403
    assert tech_client.get("/api/v1/reports/", {"location": other_location.id}).status_code == 403
    assert tech_client.get(report_url(other_report.id)).status_code == 403
    assert tech_client.get(attachment_url(other_report.id, other_attachment.id)).status_code == 403


def test_nonexistent_ids_look_the_same_as_unassigned(tech_client, assignment):
    assert tech_client.get(location_url(9999)).status_code == 403
    assert tech_client.get("/api/v1/reports/", {"location": 9999}).status_code == 403
    assert tech_client.get(report_url(9999)).status_code == 403
    assert tech_client.get(attachment_url(9999, 1)).status_code == 403


def test_attachment_of_other_report_cannot_be_fetched_through_assigned_report(
    tech_client, assignment, report, other_attachment
):
    # Assigned report id, but an attachment id that belongs to another location.
    assert tech_client.get(attachment_url(report.id, other_attachment.id)).status_code == 404


def test_malformed_location_filter_is_refused_for_technicians(tech_client, assignment):
    assert tech_client.get("/api/v1/reports/", {"location": "1 OR 1=1"}).status_code == 403


def test_assignment_of_one_technician_does_not_grant_another(client_for, assignment, other_technician, location, report):
    other = client_for(other_technician)
    assert other.get(location_url(location.id)).status_code == 403
    assert other.get("/api/v1/reports/", {"location": location.id}).status_code == 403
    assert other.get(report_url(report.id)).status_code == 403


@pytest.mark.parametrize(
    "method, url_name, payload",
    [
        ("patch", "location", {"city": "X"}),
        ("delete", "location", None),
        ("patch", "report", {"report_content": "edited"}),
        ("delete", "report", None),
        ("post", "reports", {"report_content": "new"}),
        ("post", "locations", {"street_address": "1 A St", "city": "B", "state": "IL", "zip_code": "60000"}),
    ],
)
def test_assigned_technician_has_read_only_access(tech_client, assignment, location, report, method, url_name, payload):
    url = {
        "location": location_url(location.id),
        "report": report_url(report.id),
        "reports": "/api/v1/reports/",
        "locations": "/api/v1/locations/",
    }[url_name]
    response = getattr(tech_client, method)(url, payload, format="json")
    assert response.status_code == 403
    report.refresh_from_db()
    assert report.report_content == "Annual inspection completed."
    assert Location.objects.filter(pk=location.pk).exists()


def test_deactivated_technician_loses_access(tech_client, assignment, technician, location):
    technician.is_active = False
    technician.save()
    assert tech_client.get(location_url(location.id)).status_code == 401


def test_deleting_location_removes_its_assignments(admin_client, assignment, location):
    # A location without reports can still be deleted; its assignments go with it.
    assert admin_client.delete(location_url(location.id)).status_code == 204
    assert LocationAssignment.objects.count() == 0


# --- Attachment endpoint for admins / anonymous ---------------------------------------------


def test_admin_downloads_any_attachment(admin_client, other_report, other_attachment):
    response = admin_client.get(attachment_url(other_report.id, other_attachment.id))
    assert response.status_code == 200
    assert b"".join(response.streaming_content) == PDF_CONTENT


def test_admin_gets_404_for_unknown_attachment(admin_client, report):
    assert admin_client.get(attachment_url(report.id, 9999)).status_code == 404
    assert admin_client.get(attachment_url(9999, 1)).status_code == 404


def test_missing_file_on_disk_returns_404(admin_client, report, pdf_attachment):
    pdf_attachment.file.storage.delete(pdf_attachment.file.name)
    assert admin_client.get(attachment_url(report.id, pdf_attachment.id)).status_code == 404


def test_unauthenticated_attachment_request_is_rejected(api_client, invalid_token_client, report, pdf_attachment):
    assert api_client.get(attachment_url(report.id, pdf_attachment.id)).status_code == 401
    assert invalid_token_client.get(attachment_url(report.id, pdf_attachment.id)).status_code == 401
