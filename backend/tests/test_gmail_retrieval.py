"""Tests for integrations_app.gmail.retrieve_latest_email.

get_access_token and requests.get are replaced with fakes, so no request
leaves the test run. The emails are synthetic, built with the standard
library, and run through the real base64url decoding and MIME parsing.
"""

import base64
import logging
from datetime import datetime, timezone
from email.message import EmailMessage

import pytest
import requests

from integrations_app import gmail
from integrations_app.gmail import (
    GMAIL_API_BASE,
    GmailAPIError,
    GmailAuthError,
    retrieve_latest_email,
)

MESSAGE_ID = "18c2f0a1b2c3d4e5"
ACCESS_TOKEN = "test-access-token-value"
INTERNAL_DATE_MS = 1797436800000  # 2026-12-16T16:00:00Z
SENDER = "Pat Tech <pat.tech@example.com>"
SUBJECT = "Service report - 975516 E2E Test Way"
BODY = "Inspection complete. All devices passed.\n"
PDF_BYTES = b"%PDF-1.4\n% synthetic test document\n%%EOF\n"
PDF_NAME = "inspection-report.pdf"


def build_email(*, attachments=((PDF_NAME, PDF_BYTES),), html=True, date="Wed, 16 Dec 2026 10:15:00 -0500"):
    msg = EmailMessage()
    msg["From"] = SENDER
    msg["To"] = "fieldops.mailbox@example.com"
    msg["Subject"] = SUBJECT
    if date is not None:
        msg["Date"] = date
    msg["Received"] = "from relay-1.example.com"
    msg["Received"] = "from relay-2.example.com"
    msg.set_content(BODY)
    if html:
        msg.add_alternative("<p>Inspection complete. All devices passed.</p>", subtype="html")
    for name, content in attachments:
        msg.add_attachment(content, maintype="application", subtype="pdf", filename=name)
    return msg.as_bytes()


def encode_raw(raw_bytes):
    # Gmail returns base64url without padding.
    return base64.urlsafe_b64encode(raw_bytes).decode().rstrip("=")


class FakeResponse:
    def __init__(self, status_code=200, body=None, json_error=False):
        self.status_code = status_code
        self._body = body
        self._json_error = json_error

    def json(self):
        if self._json_error:
            raise ValueError("not JSON")
        return self._body


@pytest.fixture
def gmail_api(monkeypatch):
    """Fake the token helper and the two Gmail API endpoints.

    Tests replace ``.list_response`` / ``.get_response`` (a FakeResponse or a
    list of them, consumed in order) or set ``.error``.
    """

    class Api:
        calls = []
        token_calls = []
        list_response = FakeResponse(body={"messages": [{"id": MESSAGE_ID, "threadId": "t1"}]})
        get_response = FakeResponse(
            body={"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS), "raw": encode_raw(build_email())}
        )
        error = None

    def next_response(attr):
        value = getattr(Api, attr)
        if isinstance(value, list):
            return value.pop(0)
        return value

    def fake_get(url, params=None, headers=None, timeout=None, **kwargs):
        Api.calls.append({"url": url, "params": params, "headers": headers, "timeout": timeout})
        if Api.error is not None:
            raise Api.error
        if url == f"{GMAIL_API_BASE}/messages":
            return next_response("list_response")
        if url == f"{GMAIL_API_BASE}/messages/{MESSAGE_ID}":
            return next_response("get_response")
        raise AssertionError(f"unexpected URL {url}")

    def fake_token(force_refresh=False):
        Api.token_calls.append(force_refresh)
        return ACCESS_TOKEN

    Api.calls = []
    Api.token_calls = []
    monkeypatch.setattr(gmail.requests, "get", fake_get)
    monkeypatch.setattr(gmail, "get_access_token", fake_token)
    return Api


# --- Requests sent to Gmail ----------------------------------------------------


def test_lists_newest_inbox_message_then_fetches_it_raw(gmail_api):
    retrieve_latest_email()

    list_call, get_call = gmail_api.calls
    assert list_call["url"] == "https://gmail.googleapis.com/gmail/v1/users/me/messages"
    assert list_call["params"] == {"labelIds": "INBOX", "maxResults": 1}
    assert get_call["url"] == f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{MESSAGE_ID}"
    assert get_call["params"] == {"format": "raw"}
    for call in gmail_api.calls:
        assert call["headers"] == {"Authorization": f"Bearer {ACCESS_TOKEN}"}
        assert call["timeout"]


def test_uses_existing_access_token_helper(gmail_api):
    retrieve_latest_email()
    assert gmail_api.token_calls == [False, False]


# --- Parsed result ---------------------------------------------------------------


def test_returns_parsed_email(gmail_api):
    email_data = retrieve_latest_email()

    assert email_data.message_id == MESSAGE_ID
    assert email_data.sender_email == "pat.tech@example.com"
    assert email_data.subject == SUBJECT
    assert email_data.body == BODY


def test_sent_and_received_times_are_timezone_aware(gmail_api):
    email_data = retrieve_latest_email()

    assert email_data.sent_at == datetime(2026, 12, 16, 15, 15, tzinfo=timezone.utc)
    assert email_data.sent_at.utcoffset() is not None
    assert email_data.received_at == datetime.fromtimestamp(INTERNAL_DATE_MS / 1000, tz=timezone.utc)


def test_headers_keep_order_and_repeats(gmail_api):
    headers = retrieve_latest_email().headers

    assert ("Subject", SUBJECT) in headers
    assert [v for n, v in headers if n == "Received"] == [
        "from relay-1.example.com",
        "from relay-2.example.com",
    ]


def test_pdf_attachment_name_type_and_exact_bytes(gmail_api):
    (attachment,) = retrieve_latest_email().attachments

    assert attachment.filename == PDF_NAME
    assert attachment.content_type == "application/pdf"
    assert attachment.content == PDF_BYTES
    assert attachment.size == len(PDF_BYTES)


def test_multiple_attachments_including_binary_content(gmail_api):
    binary = bytes(range(256)) * 50
    raw = build_email(attachments=[("a.pdf", PDF_BYTES), ("b.pdf", binary)])
    gmail_api.get_response = FakeResponse(
        body={"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS), "raw": encode_raw(raw)}
    )

    attachments = retrieve_latest_email().attachments

    assert [(a.filename, a.content) for a in attachments] == [("a.pdf", PDF_BYTES), ("b.pdf", binary)]


def test_email_without_attachments(gmail_api):
    raw = build_email(attachments=())
    gmail_api.get_response = FakeResponse(
        body={"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS), "raw": encode_raw(raw)}
    )

    email_data = retrieve_latest_email()

    assert email_data.attachments == []
    assert email_data.body == BODY


def test_html_only_email_uses_html_body(gmail_api):
    msg = EmailMessage()
    msg["From"] = SENDER
    msg["Subject"] = SUBJECT
    msg.set_content("<p>Only HTML</p>", subtype="html")
    gmail_api.get_response = FakeResponse(
        body={"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS), "raw": encode_raw(msg.as_bytes())}
    )

    assert "<p>Only HTML</p>" in retrieve_latest_email().body


@pytest.mark.parametrize("date", [None, "not a date"])
def test_missing_or_invalid_date_header_gives_no_sent_time(gmail_api, date):
    raw = build_email(date=date)
    gmail_api.get_response = FakeResponse(
        body={"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS), "raw": encode_raw(raw)}
    )

    email_data = retrieve_latest_email()

    assert email_data.sent_at is None
    assert email_data.received_at is not None


def test_empty_inbox_returns_none(gmail_api):
    gmail_api.list_response = FakeResponse(body={"resultSizeEstimate": 0})

    assert retrieve_latest_email() is None
    assert len(gmail_api.calls) == 1


# --- Token refresh -------------------------------------------------------------------


def test_rejected_token_is_refreshed_once_and_retried(gmail_api):
    gmail_api.list_response = [
        FakeResponse(status_code=401),
        FakeResponse(body={"messages": [{"id": MESSAGE_ID}]}),
    ]

    assert retrieve_latest_email().message_id == MESSAGE_ID
    assert gmail_api.token_calls == [False, True, False]


def test_second_401_raises(gmail_api):
    gmail_api.list_response = [FakeResponse(status_code=401), FakeResponse(status_code=401)]

    with pytest.raises(GmailAPIError, match="status 401"):
        retrieve_latest_email()
    assert gmail_api.token_calls == [False, True]


def test_token_failure_propagates(gmail_api, monkeypatch):
    def no_token(force_refresh=False):
        raise GmailAuthError("Google refused the token request (status 400, error invalid_grant).")

    monkeypatch.setattr(gmail, "get_access_token", no_token)

    with pytest.raises(GmailAuthError):
        retrieve_latest_email()
    assert gmail_api.calls == []


# --- Gmail API errors --------------------------------------------------------------


@pytest.mark.parametrize("status_code", [403, 404, 429, 500])
def test_error_status_from_list_raises(gmail_api, status_code):
    gmail_api.list_response = FakeResponse(status_code=status_code, body={"error": {}})

    with pytest.raises(GmailAPIError, match=f"status {status_code}"):
        retrieve_latest_email()


def test_error_status_from_get_raises(gmail_api):
    gmail_api.get_response = FakeResponse(status_code=404)

    with pytest.raises(GmailAPIError, match="status 404"):
        retrieve_latest_email()


@pytest.mark.parametrize("error", [requests.ConnectionError("down"), requests.Timeout("slow")])
def test_network_failure_raises(gmail_api, error):
    gmail_api.error = error

    with pytest.raises(GmailAPIError, match="Could not reach"):
        retrieve_latest_email()


@pytest.mark.parametrize(
    "list_response",
    [
        FakeResponse(json_error=True),
        FakeResponse(body=["not", "a", "dict"]),
        FakeResponse(body={"messages": [{}]}),
        FakeResponse(body={"messages": ["not-a-dict"]}),
    ],
)
def test_malformed_list_response_raises(gmail_api, list_response):
    gmail_api.list_response = list_response

    with pytest.raises(GmailAPIError):
        retrieve_latest_email()


@pytest.mark.parametrize(
    "body",
    [
        {"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS)},  # no raw
        {"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS), "raw": ""},
        {"id": MESSAGE_ID, "raw": "AAAA"},  # no internalDate
        {"id": MESSAGE_ID, "internalDate": "soon", "raw": "AAAA"},
        {"id": MESSAGE_ID, "internalDate": str(INTERNAL_DATE_MS), "raw": "A"},  # bad base64
    ],
)
def test_malformed_message_raises(gmail_api, body):
    gmail_api.get_response = FakeResponse(body=body)

    with pytest.raises(GmailAPIError):
        retrieve_latest_email()


# --- Logging -----------------------------------------------------------------------


def test_logs_contain_no_token_or_email_contents(gmail_api, caplog):
    with caplog.at_level(logging.DEBUG, logger="integrations_app"):
        retrieve_latest_email()

    assert f"Gmail email retrieved: id={MESSAGE_ID}" in caplog.text
    assert "attachments=1" in caplog.text
    for sensitive in (ACCESS_TOKEN, "pat.tech@example.com", SUBJECT, "Inspection complete", PDF_NAME):
        assert sensitive not in caplog.text


# --- Webhook handler integration ---------------------------------------------------


NOTIFICATION = gmail.GmailNotification(email_address="fieldops.mailbox@example.com", history_id="1")


def test_notification_handler_passes_retrieved_email_to_processing(gmail_api, monkeypatch):
    processed = []
    monkeypatch.setattr("integrations_app.ingestion.process_email", processed.append)

    gmail.handle_gmail_notification(NOTIFICATION)

    (email_data,) = processed
    assert email_data.message_id == MESSAGE_ID
    assert email_data.attachments[0].content == PDF_BYTES


def test_notification_handler_raises_retrieval_errors_for_retry(gmail_api, monkeypatch):
    processed = []
    monkeypatch.setattr("integrations_app.ingestion.process_email", processed.append)
    gmail_api.list_response = FakeResponse(status_code=500)

    with pytest.raises(GmailAPIError):
        gmail.handle_gmail_notification(NOTIFICATION)
    assert processed == []


def test_notification_handler_skips_processing_for_empty_inbox(gmail_api, monkeypatch):
    processed = []
    monkeypatch.setattr("integrations_app.ingestion.process_email", processed.append)
    gmail_api.list_response = FakeResponse(body={"resultSizeEstimate": 0})

    assert gmail.handle_gmail_notification(NOTIFICATION) is None
    assert processed == []
