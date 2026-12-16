"""Tests for integrations_app.gmail.send_email (users.messages.send).

get_access_token and requests.post are faked; nothing leaves the test run.
"""

import base64
import json
import logging
from email import message_from_bytes, policy

import pytest
import requests

from integrations_app import gmail
from integrations_app.gmail import GMAIL_API_BASE, GmailAPIError, GmailAuthError, send_email

ACCESS_TOKEN = "test-access-token-value"


class FakeResponse:
    def __init__(self, status_code=200, body=None):
        self.status_code = status_code
        self._body = body

    def json(self):
        if self._body is None:
            raise ValueError("not JSON")
        return self._body


@pytest.fixture
def gmail_send(monkeypatch):
    class Api:
        calls = []
        token_calls = []
        responses = [FakeResponse(body={"id": "sent-123", "threadId": "t1", "labelIds": ["SENT"]})]
        error = None

    def fake_post(url, json=None, headers=None, timeout=None, **kwargs):
        Api.calls.append({"url": url, "json": json, "headers": headers, "timeout": timeout})
        if Api.error is not None:
            raise Api.error
        return Api.responses.pop(0) if len(Api.responses) > 1 else Api.responses[0]

    def fake_token(force_refresh=False):
        Api.token_calls.append(force_refresh)
        return ACCESS_TOKEN

    Api.calls, Api.token_calls = [], []
    monkeypatch.setattr(gmail.requests, "post", fake_post)
    monkeypatch.setattr(gmail, "get_access_token", fake_token)
    return Api


def sent_message(call):
    raw = call["json"]["raw"]
    return message_from_bytes(base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)), policy=policy.default)


def test_sends_raw_message_and_returns_id(gmail_send):
    assert send_email("tech@example.com", "Service history: 1 Main St", "Hello\nLink") == "sent-123"

    (call,) = gmail_send.calls
    assert call["url"] == f"{GMAIL_API_BASE}/messages/send"
    assert call["headers"] == {"Authorization": f"Bearer {ACCESS_TOKEN}"}
    assert call["timeout"]
    msg = sent_message(call)
    assert msg["To"] == "tech@example.com"
    assert msg["Subject"] == "Service history: 1 Main St"
    assert msg.get_content() == "Hello\nLink\n"


def test_subject_line_breaks_cannot_inject_headers(gmail_send):
    send_email("tech@example.com", "Hi\r\nBcc: attacker@example.com", "body")

    msg = sent_message(gmail_send.calls[0])
    assert msg["Bcc"] is None
    assert msg["Subject"] == "Hi Bcc: attacker@example.com"


def test_expired_token_is_refreshed_once(gmail_send):
    gmail_send.responses = [FakeResponse(status_code=401), FakeResponse(body={"id": "sent-9"})]

    assert send_email("tech@example.com", "s", "b") == "sent-9"
    assert gmail_send.token_calls == [False, True]


@pytest.mark.parametrize("status_code", [400, 403, 429, 500])
def test_rejected_send_raises(gmail_send, status_code):
    # 403 is what Gmail returns when the token lacks the gmail.send scope.
    gmail_send.responses = [FakeResponse(status_code=status_code, body={"error": {}})]
    with pytest.raises(GmailAPIError, match=f"status {status_code}"):
        send_email("tech@example.com", "s", "b")


def test_network_error_raises(gmail_send):
    gmail_send.error = requests.ConnectionError("down")
    with pytest.raises(GmailAPIError, match="Could not reach"):
        send_email("tech@example.com", "s", "b")


@pytest.mark.parametrize("body", [None, {}, {"id": ""}, {"id": 5}])
def test_response_without_message_id_raises(gmail_send, body):
    gmail_send.responses = [FakeResponse(body=body)]
    with pytest.raises(GmailAPIError):
        send_email("tech@example.com", "s", "b")


def test_token_failure_propagates_without_calling_gmail(gmail_send, monkeypatch):
    def no_token(force_refresh=False):
        raise GmailAuthError("not configured")

    monkeypatch.setattr(gmail, "get_access_token", no_token)
    with pytest.raises(GmailAuthError):
        send_email("tech@example.com", "s", "b")
    assert gmail_send.calls == []


def test_log_masks_recipient_and_omits_contents(gmail_send, caplog):
    with caplog.at_level(logging.INFO, logger="integrations_app"):
        send_email("tech@example.com", "Service history: 1 Main St", "secret body")

    assert "Gmail email sent: id=sent-123 to=t***@example.com" in caplog.text
    for sensitive in ("tech@example.com", "1 Main St", "secret body", ACCESS_TOKEN):
        assert sensitive not in caplog.text
