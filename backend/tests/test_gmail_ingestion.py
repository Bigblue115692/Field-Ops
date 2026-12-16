"""Tests for integrations_app.ingestion.process_email (email -> ServiceReport).

Emails are synthetic GmailEmail objects; nothing calls Google. Uploaded
files go to a temporary MEDIA_ROOT (see conftest.isolate_media_and_cache).
"""

import logging
import os
import re
from datetime import datetime, timezone

import pytest
from django.conf import settings as django_settings
from django.core.files.storage import FileSystemStorage

from integrations_app import gmail, ingestion
from integrations_app.gmail import EmailAttachment, GmailEmail, GmailNotification
from integrations_app.ingestion import EmailRejected, process_email
from service_app.models import Location, ReportAttachment, ServiceReport
from service_app.validators import MAX_ATTACHMENT_SIZE

GMAIL_ID = "18c2f0a1b2c3d4e5"
RECEIVED_AT = datetime(2026, 12, 16, 16, 0, tzinfo=timezone.utc)
SUBJECT = "Service Report - 100 Main St, Springfield, IL 62701"  # matches conftest `location`
BODY = "Annual inspection complete. All devices passed.\n"
PDF_BYTES = b"%PDF-1.4\n% synthetic test document\n%%EOF\n"


def pdf(name="inspection.pdf", content=PDF_BYTES, content_type="application/pdf"):
    return EmailAttachment(filename=name, content_type=content_type, content=content)


def gmail_auth_results(domain="example.com", dkim="pass", spf="pass", dmarc="pass", authserv_id="mx.google.com"):
    """An Authentication-Results value shaped like the one Gmail adds."""
    return (
        f"{authserv_id};\r\n"
        f"       dkim={dkim} header.i=@{domain} header.s=s1 header.b=AbC123;\r\n"
        f"       spf={spf} (google.com: domain of tech@{domain} designates 192.0.2.1 as "
        f"permitted sender) smtp.mailfrom=tech@{domain};\r\n"
        f"       dmarc={dmarc} (p=REJECT sp=REJECT dis=NONE) header.from={domain}"
    )


def gmail_headers(sender="tech@example.com", subject=SUBJECT, auth=None, extra_top=(), extra_sender=()):
    """Headers in Gmail's order: Gmail's trace headers first, then the sender's."""
    domain = sender.rpartition("@")[2] or "example.com"
    return [
        ("Delivered-To", "fieldops.mailbox@example.com"),
        *extra_top,
        ("Received", "from mail.example.com by mx.google.com"),
        ("Authentication-Results", gmail_auth_results(domain) if auth is None else auth),
        # Everything below came from the sender.
        *extra_sender,
        ("DKIM-Signature", "v=1; a=rsa-sha256; d=example.com; s=s1; b=AbC123"),
        ("From", f"Pat Tech <{sender}>"),
        ("Subject", subject),
    ]


def make_email(sender="tech@example.com", subject=SUBJECT, attachments=None, message_id=GMAIL_ID,
               body=BODY, headers=None):
    return GmailEmail(
        message_id=message_id,
        sender_email=sender.lower(),
        sent_at=RECEIVED_AT,
        received_at=RECEIVED_AT,
        subject=subject,
        headers=gmail_headers(sender, subject) if headers is None else headers,
        body=body,
        attachments=[pdf()] if attachments is None else attachments,
    )


def stored_files():
    root = django_settings.MEDIA_ROOT
    return [os.path.join(d, f) for d, _, files in os.walk(root) for f in files]


# --- Successful ingestion ------------------------------------------------------------


def test_creates_report_mapped_from_email(technician, location):
    report = process_email(make_email())

    report.refresh_from_db()
    assert report.location == location
    assert report.technician == technician
    assert report.sender_email == "tech@example.com"
    assert report.received_at == RECEIVED_AT
    assert report.report_content == BODY
    assert report.gmail_message_id == GMAIL_ID


def test_saves_pdf_attachments_with_exact_content(technician, location):
    report = process_email(make_email(attachments=[pdf("a.pdf"), pdf("b.pdf", PDF_BYTES + b"2")]))

    attachments = list(report.attachments.order_by("pk"))
    assert [os.path.basename(a.file.name) for a in attachments] == ["a.pdf", "b.pdf"]
    assert all(a.file.name.startswith("reports/") for a in attachments)
    contents = []
    for a in attachments:
        with a.file.open("rb") as f:
            contents.append(f.read())
    assert contents == [PDF_BYTES, PDF_BYTES + b"2"]


def test_email_without_attachments_creates_report_without_attachments(technician, location):
    report = process_email(make_email(attachments=[]))
    assert report.attachments.count() == 0


def test_sender_matching_is_case_insensitive(technician, location):
    report = process_email(make_email(sender="Tech@Example.COM"))
    assert report.technician == technician


# --- Location -------------------------------------------------------------------------


def test_location_matching_ignores_case_and_extra_spaces(technician, location):
    report = process_email(make_email(subject="service report -  100  MAIN st ,  springfield, il 62701"))

    assert report.location == location
    assert Location.objects.count() == 1


def test_unknown_location_is_created(technician, location):
    report = process_email(make_email(subject="Service Report - 975516 E2E Test Way, Testburg, il 60601"))

    new = report.location
    assert new != location
    assert (new.street_address, new.city, new.state, new.zip_code) == (
        "975516 E2E Test Way", "Testburg", "IL", "60601",
    )
    assert Location.objects.count() == 2


@pytest.mark.parametrize(
    "subject",
    [
        "Service Report: 100 Main St, Springfield, IL 62701",
        "SERVICE REPORT – 100 Main St, Springfield, IL 62701",
        "Service Report - 100 Main St, Springfield, IL 62701-1234",
    ],
)
def test_accepted_subject_variants(technician, location, subject):
    assert process_email(make_email(subject=subject)) is not None


@pytest.mark.parametrize(
    "subject",
    [
        "",
        "Inspection done",
        "Service Report",
        "Service Report - 100 Main St, Springfield",
        "Service Report - 100 Main St, Springfield, Illinois 62701",
        "Service Report - 100 Main St, Springfield, IL 6270",
        "Re: Service Report - 100 Main St, Springfield, IL 62701",
        "Service Report - , Springfield, IL 62701",
    ],
)
def test_subject_without_location_is_rejected(technician, location, subject):
    with pytest.raises(EmailRejected, match="subject does not contain a service location"):
        process_email(make_email(subject=subject))
    assert ServiceReport.objects.count() == 0
    assert Location.objects.count() == 1


# --- Sender validation ----------------------------------------------------------------


@pytest.mark.parametrize("sender", ["stranger@example.com", "inactive.tech@example.com", "admin@example.com"])
def test_sender_that_is_not_an_active_technician_is_rejected(
    technician, inactive_technician, admin_user, location, sender
):
    with pytest.raises(EmailRejected, match="not a registered, active technician"):
        process_email(make_email(sender=sender))
    assert ServiceReport.objects.count() == 0
    assert stored_files() == []


# --- Sender authentication (Gmail Authentication-Results) ---------------------------


def assert_auth_rejected(email, reason):
    with pytest.raises(EmailRejected, match=re.escape(f"sender authentication failed ({reason})")):
        process_email(email)
    assert ServiceReport.objects.count() == 0
    assert Location.objects.count() <= 1
    assert stored_files() == []


def test_gmail_authenticated_sender_is_accepted(technician, location):
    assert process_email(make_email()) is not None


@pytest.mark.parametrize("dkim, spf", [("pass", "fail"), ("fail", "pass"), ("pass", "softfail")])
def test_dmarc_pass_with_one_passing_mechanism_is_accepted(technician, location, dkim, spf):
    auth = gmail_auth_results(dkim=dkim, spf=spf)
    assert process_email(make_email(headers=gmail_headers(auth=auth))) is not None


@pytest.mark.parametrize("dmarc", ["fail", "none", "bestguesspass", "temperror", "permerror"])
def test_dmarc_other_than_pass_is_rejected(technician, location, dmarc):
    auth = gmail_auth_results(dmarc=dmarc)
    assert_auth_rejected(make_email(headers=gmail_headers(auth=auth)), "DMARC did not pass")


def test_missing_dmarc_result_is_rejected(technician, location):
    auth = "mx.google.com; dkim=pass header.i=@example.com; spf=pass smtp.mailfrom=tech@example.com"
    assert_auth_rejected(make_email(headers=gmail_headers(auth=auth)), "DMARC did not pass")


def test_dmarc_pass_for_another_domain_is_rejected(technician, location):
    # Aligned for attacker.example, but the From address claims example.com.
    auth = gmail_auth_results(domain="attacker.example")
    assert_auth_rejected(
        make_email(headers=gmail_headers(auth=auth)), "DMARC result is not for the From domain"
    )


def test_dmarc_pass_without_header_from_is_rejected(technician, location):
    auth = "mx.google.com; dkim=pass header.i=@example.com; spf=pass; dmarc=pass (p=NONE)"
    assert_auth_rejected(
        make_email(headers=gmail_headers(auth=auth)), "DMARC result is not for the From domain"
    )


def test_dmarc_pass_without_spf_or_dkim_pass_is_rejected(technician, location):
    auth = gmail_auth_results(dkim="fail", spf="fail")
    assert_auth_rejected(make_email(headers=gmail_headers(auth=auth)), "neither SPF nor DKIM passed")


def test_missing_authentication_results_is_rejected(technician, location):
    headers = [h for h in gmail_headers() if h[0] != "Authentication-Results"]
    assert_auth_rejected(make_email(headers=headers), "no Authentication-Results header")


def test_only_arc_authentication_results_is_not_trusted(technician, location):
    headers = [
        ("ARC-Authentication-Results", "i=1; " + gmail_auth_results()) if h[0] == "Authentication-Results" else h
        for h in gmail_headers()
    ]
    assert_auth_rejected(make_email(headers=headers), "no Authentication-Results header")


@pytest.mark.parametrize("authserv_id", ["mail.attacker.example", "mx.google.com.attacker.example", ""])
def test_authentication_results_not_from_gmail_is_rejected(technician, location, authserv_id):
    auth = gmail_auth_results(authserv_id=authserv_id)
    assert_auth_rejected(
        make_email(headers=gmail_headers(auth=auth)), "Authentication-Results header was not added by Gmail"
    )


def test_forged_passing_header_below_gmail_failing_header_is_ignored(technician, location):
    # The sender adds a fake "everything passed" header; Gmail's own header
    # (above it) says DMARC failed. Only Gmail's header counts.
    headers = gmail_headers(
        auth=gmail_auth_results(dmarc="fail", dkim="fail", spf="fail"),
        extra_sender=[("Authentication-Results", gmail_auth_results())],
    )
    assert_auth_rejected(make_email(headers=headers), "DMARC did not pass")


def test_forged_header_when_gmail_header_is_missing_is_not_trusted(technician, location):
    # No Gmail header at all: the first Authentication-Results is the sender's
    # own; claiming mx.google.com only works if it sits above Gmail's trace
    # headers, which a sender cannot do. Here it claims another server.
    headers = [h for h in gmail_headers() if h[0] != "Authentication-Results"]
    headers.insert(-2, ("Authentication-Results", gmail_auth_results(authserv_id="relay.attacker.example")))
    assert_auth_rejected(make_email(headers=headers), "Authentication-Results header was not added by Gmail")


def test_comments_cannot_inject_results(technician, location):
    # "dmarc=pass header.from=example.com" only appears inside a comment.
    auth = (
        "mx.google.com; dkim=fail (; dmarc=pass header.from=example.com) header.i=@example.com; "
        "spf=fail smtp.mailfrom=tech@example.com; dmarc=fail (p=REJECT) header.from=example.com"
    )
    assert_auth_rejected(make_email(headers=gmail_headers(auth=auth)), "DMARC did not pass")


def test_header_matching_is_case_insensitive(technician, location):
    auth = "MX.GOOGLE.COM; DKIM=PASS header.i=@Example.com; SPF=Pass; DMARC=PASS (p=NONE) HEADER.FROM=Example.COM"
    assert process_email(make_email(headers=gmail_headers(auth=auth))) is not None


@pytest.mark.parametrize(
    "from_headers",
    [
        [],
        [("From", "Pat Tech <tech@example.com>"), ("From", "x@attacker.example")],
        [("From", "tech@example.com, x@attacker.example")],
    ],
)
def test_message_must_have_exactly_one_from_address(technician, location, from_headers):
    headers = [h for h in gmail_headers() if h[0] != "From"] + from_headers
    assert_auth_rejected(make_email(headers=headers), "message must have exactly one From address")


def test_authentication_is_checked_before_technician_lookup(location, caplog):
    # A spoofed email claiming to be a technician fails authentication.
    auth = gmail_auth_results(dmarc="fail")
    with caplog.at_level(logging.INFO, logger="integrations_app"):
        assert_auth_rejected(make_email(headers=gmail_headers(auth=auth)), "DMARC did not pass")


def test_auth_rejection_reason_does_not_leak_domains(technician, location):
    auth = gmail_auth_results(domain="attacker.example")
    with pytest.raises(EmailRejected) as excinfo:
        process_email(make_email(headers=gmail_headers(auth=auth)))
    assert "example" not in excinfo.value.reason


def test_sender_without_address_is_rejected(technician, location):
    assert_auth_rejected(make_email(sender=""), "From address has no domain")


def test_superuser_sender_is_rejected(django_user_model, location):
    django_user_model.objects.create_user(
        username="root@example.com", email="root@example.com", password="x", is_superuser=True
    )
    with pytest.raises(EmailRejected):
        process_email(make_email(sender="root@example.com"))


def test_unknown_sender_does_not_create_location(technician):
    with pytest.raises(EmailRejected):
        process_email(make_email(sender="stranger@example.com"))
    assert Location.objects.count() == 0


# --- Duplicate prevention -------------------------------------------------------------


def test_same_gmail_message_is_ingested_once(technician, location):
    first = process_email(make_email())
    files_after_first = stored_files()

    assert process_email(make_email()) is None
    assert ServiceReport.objects.count() == 1
    assert ServiceReport.objects.get().pk == first.pk
    assert stored_files() == files_after_first


def test_different_gmail_messages_create_separate_reports(technician, location):
    process_email(make_email(message_id="msg-1"))
    process_email(make_email(message_id="msg-2"))
    assert ServiceReport.objects.count() == 2


def test_concurrent_duplicate_is_skipped_and_leaves_no_files(technician, location, monkeypatch):
    # Simulate another delivery committing the same email after our check.
    original_parse = ingestion._parse_location

    def parse_then_race(subject):
        ServiceReport.objects.create(
            location=location, technician=technician, sender_email="tech@example.com",
            received_at=RECEIVED_AT, report_content="first", gmail_message_id=GMAIL_ID,
        )
        return original_parse(subject)

    monkeypatch.setattr(ingestion, "_parse_location", parse_then_race)

    assert process_email(make_email()) is None
    assert ServiceReport.objects.count() == 1
    assert ReportAttachment.objects.count() == 0
    assert stored_files() == []


def test_api_reports_without_gmail_id_do_not_conflict(report, technician, location):
    # Existing/manual reports keep gmail_message_id = NULL; several NULLs are allowed.
    ServiceReport.objects.create(
        location=location, technician=technician, sender_email="tech@example.com",
        received_at=RECEIVED_AT, report_content="manual",
    )
    assert process_email(make_email()) is not None
    assert ServiceReport.objects.filter(gmail_message_id__isnull=True).count() == 2


# --- PDF validation -------------------------------------------------------------------


def test_non_pdf_attachments_are_ignored(technician, location):
    report = process_email(
        make_email(attachments=[pdf(), EmailAttachment("signature.png", "image/png", b"\x89PNG....")])
    )
    assert [os.path.basename(a.file.name) for a in report.attachments.all()] == ["inspection.pdf"]


@pytest.mark.parametrize(
    "attachment, message",
    [
        (pdf(content=b"not really a pdf"), "not a valid PDF"),
        (pdf(content=b"%PDF-" + b"0" * MAX_ATTACHMENT_SIZE), "10 MB or smaller"),
        (pdf(name="report.txt"), "Only PDF attachments"),  # typed application/pdf
        (pdf(name="   "), "no file name"),
    ],
)
def test_invalid_pdf_rejects_whole_email(technician, location, attachment, message):
    with pytest.raises(EmailRejected, match=message):
        process_email(make_email(attachments=[pdf("good.pdf"), attachment]))

    assert ServiceReport.objects.count() == 0
    assert ReportAttachment.objects.count() == 0
    assert stored_files() == []


def test_attachment_name_cannot_escape_upload_folder(technician, location):
    report = process_email(make_email(attachments=[pdf("../../../etc/evil.pdf"), pdf("..\\..\\win.pdf")]))

    names = [a.file.name for a in report.attachments.order_by("pk")]
    assert [os.path.basename(n) for n in names] == ["evil.pdf", "win.pdf"]
    assert all(n.startswith("reports/") and ".." not in n for n in names)
    root = os.path.realpath(django_settings.MEDIA_ROOT)
    assert all(os.path.realpath(p).startswith(root) for p in stored_files())


# --- Atomicity ------------------------------------------------------------------------


def test_storage_failure_rolls_back_everything_and_removes_files(technician, monkeypatch):
    original_save = FileSystemStorage._save
    calls = []

    def fail_on_second(self, name, content):
        calls.append(name)
        if len(calls) == 2:
            raise OSError("disk full")
        return original_save(self, name, content)

    monkeypatch.setattr(FileSystemStorage, "_save", fail_on_second)
    email = make_email(
        subject="Service Report - 1 New Rd, Newtown, IL 60000",
        attachments=[pdf("a.pdf"), pdf("b.pdf")],
    )

    with pytest.raises(OSError):
        process_email(email)

    assert ServiceReport.objects.count() == 0
    assert ReportAttachment.objects.count() == 0
    assert Location.objects.count() == 0  # the new location rolled back too
    assert stored_files() == []  # the first, already-written PDF was removed

    monkeypatch.setattr(FileSystemStorage, "_save", original_save)
    assert process_email(email) is not None  # a retry succeeds


# --- Logging --------------------------------------------------------------------------


def test_success_log_has_ids_but_no_email_contents(technician, location, caplog):
    with caplog.at_level(logging.DEBUG, logger="integrations_app"):
        report = process_email(make_email())

    assert f"Service report created: report={report.pk}" in caplog.text
    assert f"gmail_id={GMAIL_ID}" in caplog.text
    for sensitive in ("tech@example.com", "Main St", "Annual inspection", "inspection.pdf"):
        assert sensitive not in caplog.text


# --- Notification handler integration -------------------------------------------------

NOTIFICATION = GmailNotification(email_address="fieldops.mailbox@example.com", history_id="1")


def test_handler_creates_report_from_retrieved_email(technician, location, monkeypatch):
    monkeypatch.setattr(gmail, "retrieve_latest_email", lambda: make_email())

    report = gmail.handle_gmail_notification(NOTIFICATION)

    assert report.gmail_message_id == GMAIL_ID
    assert report.attachments.count() == 1


def test_handler_logs_rejection_with_masked_sender(technician, location, monkeypatch, caplog):
    monkeypatch.setattr(gmail, "retrieve_latest_email", lambda: make_email(sender="stranger@example.com"))

    with caplog.at_level(logging.INFO, logger="integrations_app"):
        assert gmail.handle_gmail_notification(NOTIFICATION) is None

    assert (
        f"Gmail email rejected: id={GMAIL_ID} sender=s***@example.com "
        "reason=sender is not a registered, active technician"
    ) in caplog.text
    assert "stranger@example.com" not in caplog.text
    assert ServiceReport.objects.count() == 0
