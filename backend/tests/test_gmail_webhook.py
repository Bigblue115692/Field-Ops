"""Tests for POST /api/integrations/gmail/webhook/ (Google Pub/Sub push).

Tokens are real RS256 JWTs signed with a throwaway test key. Only the
download of Google's signing certificates is mocked, so google-auth's
signature, expiry, audience and issuer checks run for real.
"""

import base64
import datetime as dt
import json
import logging
import time

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from google.auth import crypt, exceptions as google_exceptions, jwt as google_jwt
from rest_framework.test import APIClient

URL = "/api/integrations/gmail/webhook/"
AUDIENCE = "https://webhook.example.test/api/integrations/gmail/webhook/"
SERVICE_ACCOUNT = "push-sa@test-project.iam.gserviceaccount.com"
SUBSCRIPTION = "projects/test-project/subscriptions/test-push"
KEY_ID = "test-key-1"
MAILBOX = "fieldops.mailbox@example.com"


def _make_key_and_cert():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "test-signer")])
    now = dt.datetime.now(dt.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - dt.timedelta(days=1))
        .not_valid_after(now + dt.timedelta(days=1))
        .sign(key, hashes.SHA256())
    )
    key_pem = key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    return key_pem, cert.public_bytes(serialization.Encoding.PEM).decode()


SIGNING_KEY_PEM, SIGNING_CERT_PEM = _make_key_and_cert()
OTHER_KEY_PEM, _ = _make_key_and_cert()


@pytest.fixture(autouse=True)
def pubsub_settings(settings, monkeypatch):
    settings.PUBSUB_PUSH_AUDIENCE = AUDIENCE
    settings.PUBSUB_PUSH_SERVICE_ACCOUNT = SERVICE_ACCOUNT
    monkeypatch.setattr(
        "google.oauth2.id_token._fetch_certs",
        lambda request, url: {KEY_ID: SIGNING_CERT_PEM},
    )


@pytest.fixture(autouse=True)
def retrieval_calls(monkeypatch):
    """Stub Gmail retrieval so webhook tests never call Google."""
    calls = []
    monkeypatch.setattr(
        "integrations_app.gmail.retrieve_latest_email", lambda: calls.append(1)
    )
    return calls


def make_token(key_pem=SIGNING_KEY_PEM, **overrides):
    now = int(time.time())
    claims = {
        "iss": "https://accounts.google.com",
        "aud": AUDIENCE,
        "email": SERVICE_ACCOUNT,
        "email_verified": True,
        "sub": "1234567890",
        "iat": now,
        "exp": now + 3600,
    }
    claims.update(overrides)
    claims = {k: v for k, v in claims.items() if v is not None}
    signer = crypt.RSASigner.from_string(key_pem, key_id=KEY_ID)
    return google_jwt.encode(signer, claims).decode()


def encode_data(obj):
    raw = obj if isinstance(obj, bytes) else json.dumps(obj).encode()
    return base64.b64encode(raw).decode()


def make_envelope(data=None, **message_overrides):
    if data is None:
        data = encode_data({"emailAddress": MAILBOX, "historyId": 123456789})
    message = {
        "data": data,
        "messageId": "9876543210",
        "publishTime": "2026-12-15T12:00:00.000Z",
        "attributes": {},
    }
    message.update(message_overrides)
    return {"message": message, "subscription": SUBSCRIPTION}


def post(token=None, body=None, raw=None, content_type="application/json", header=None):
    client = APIClient()
    if header is not None:
        client.credentials(HTTP_AUTHORIZATION=header)
    elif token is not None:
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    payload = raw if raw is not None else json.dumps(make_envelope() if body is None else body)
    return client.generic("POST", URL, payload, content_type=content_type)


# --- Success -----------------------------------------------------------------


def test_authenticated_valid_notification_is_accepted():
    response = post(make_token())
    assert response.status_code == 200
    assert response.json() == {"detail": "Notification accepted."}


def test_notification_is_decoded_and_fields_extracted(monkeypatch):
    received = []
    monkeypatch.setattr("integrations_app.views.handle_gmail_notification", received.append)

    response = post(make_token())

    assert response.status_code == 200
    assert len(received) == 1
    notification = received[0]
    assert notification.email_address == MAILBOX
    assert notification.history_id == "123456789"
    assert notification.message_id == "9876543210"


def test_history_id_sent_as_string_is_accepted(monkeypatch):
    received = []
    monkeypatch.setattr("integrations_app.views.handle_gmail_notification", received.append)
    body = make_envelope(data=encode_data({"emailAddress": MAILBOX, "historyId": "42"}))

    assert post(make_token(), body).status_code == 200
    assert received[0].history_id == "42"


def test_valid_notification_triggers_email_retrieval(retrieval_calls):
    assert post(make_token()).status_code == 200
    assert retrieval_calls == [1]


def test_rejected_requests_do_not_trigger_email_retrieval(retrieval_calls):
    assert post().status_code == 401
    assert post(make_token(aud="https://other.example.test/")).status_code == 401
    assert post(make_token(), raw="{not json").status_code == 400
    assert retrieval_calls == []


@pytest.mark.parametrize("error_name", ["GmailAPIError", "GmailAuthError", "DatabaseError", "OSError"])
def test_temporary_failure_returns_503_so_pubsub_retries(monkeypatch, caplog, error_name):
    from django.db import DatabaseError

    from integrations_app.gmail import GmailAPIError, GmailAuthError

    error = {"GmailAPIError": GmailAPIError, "GmailAuthError": GmailAuthError,
             "DatabaseError": DatabaseError, "OSError": OSError}[error_name]

    def fail():
        raise error("detail that must not be logged")

    monkeypatch.setattr("integrations_app.gmail.retrieve_latest_email", fail)
    with caplog.at_level(logging.INFO, logger="integrations_app"):
        response = post(make_token())

    assert response.status_code == 503
    assert response.json() == {"detail": "Notification could not be processed."}
    assert f"Pub/Sub will retry ({error_name})" in caplog.text
    assert "detail that must not be logged" not in caplog.text


def test_minimal_envelope_without_optional_fields_is_accepted():
    body = {"message": {"data": encode_data({"emailAddress": MAILBOX, "historyId": 1})},
            "subscription": SUBSCRIPTION}
    assert post(make_token(), body).status_code == 200


def test_success_log_masks_mailbox_and_omits_token(caplog):
    token = make_token()
    with caplog.at_level(logging.INFO, logger="integrations_app"):
        assert post(token).status_code == 200
    text = caplog.text
    assert "Gmail notification accepted" in text
    assert "historyId=123456789" in text
    assert "f***@example.com" in text
    assert MAILBOX not in text
    assert token not in text


# --- Authentication ------------------------------------------------------------


def test_missing_authorization_is_rejected():
    response = post()
    assert response.status_code == 401
    assert response["WWW-Authenticate"] == "Bearer"


@pytest.mark.parametrize("header", [
    "Bearer",
    "Bearer a b",
    "Token abc123",
    "Basic dXNlcjpwYXNz",
])
def test_malformed_authorization_header_is_rejected(header):
    assert post(header=header).status_code == 401


def test_garbage_token_is_rejected():
    assert post("not-a-jwt").status_code == 401


def test_internal_api_token_is_not_accepted(client_for, admin_user):
    # A valid Field Ops DRF token must not authenticate the webhook.
    from rest_framework.authtoken.models import Token
    key = Token.objects.create(user=admin_user).key
    assert post(header=f"Token {key}").status_code == 401
    assert post(key).status_code == 401


def test_expired_token_is_rejected():
    past = int(time.time()) - 7200
    assert post(make_token(iat=past, exp=past + 3600)).status_code == 401


def test_token_signed_by_unknown_key_is_rejected():
    assert post(make_token(key_pem=OTHER_KEY_PEM)).status_code == 401


def test_tampered_token_is_rejected():
    header, payload, signature = make_token().split(".")
    claims = json.loads(base64.urlsafe_b64decode(payload + "=="))
    claims["email"] = "attacker@evil.example"
    forged = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")
    assert post(f"{header}.{forged}.{signature}").status_code == 401


def test_wrong_audience_is_rejected():
    assert post(make_token(aud="https://other.example.test/webhook/")).status_code == 401


def test_wrong_issuer_is_rejected():
    assert post(make_token(iss="https://evil.example.test")).status_code == 401


def test_wrong_service_account_is_rejected():
    token = make_token(email="other-sa@test-project.iam.gserviceaccount.com")
    assert post(token).status_code == 401


def test_unverified_service_account_email_is_rejected():
    assert post(make_token(email_verified=False)).status_code == 401


def test_token_without_email_claim_is_rejected():
    assert post(make_token(email=None, email_verified=None)).status_code == 401


@pytest.mark.parametrize("setting", ["PUBSUB_PUSH_AUDIENCE", "PUBSUB_PUSH_SERVICE_ACCOUNT"])
def test_missing_configuration_fails_closed(settings, setting):
    setattr(settings, setting, "")
    assert post(make_token()).status_code == 401


def test_certificate_fetch_failure_returns_503(monkeypatch):
    def fail(request, url):
        raise google_exceptions.TransportError("unreachable")

    monkeypatch.setattr("google.oauth2.id_token._fetch_certs", fail)
    assert post(make_token()).status_code == 503


def test_unauthenticated_request_is_rejected_before_payload_parsing():
    assert post(raw="{not json").status_code == 401


def test_rejection_logs_never_contain_the_token(caplog):
    token = make_token(aud="https://other.example.test/webhook/")
    with caplog.at_level(logging.INFO, logger="integrations_app"):
        assert post(token).status_code == 401
    assert "token verification failed" in caplog.text
    assert token not in caplog.text


# --- Payload validation ---------------------------------------------------------


def test_malformed_json_body_is_rejected():
    assert post(make_token(), raw="{not json").status_code == 400


def test_non_json_content_type_is_rejected():
    assert post(make_token(), raw="hello", content_type="text/plain").status_code == 415


def test_invalid_base64_data_is_rejected():
    response = post(make_token(), make_envelope(data="***not base64***"))
    assert response.status_code == 400
    assert "message" in response.json()


def test_base64_data_that_is_not_json_is_rejected():
    assert post(make_token(), make_envelope(data=encode_data(b"plain text"))).status_code == 400


def test_base64_data_that_is_a_json_list_is_rejected():
    assert post(make_token(), make_envelope(data=encode_data([1, 2]))).status_code == 400


@pytest.mark.parametrize("payload", [
    {"historyId": 1},
    {"emailAddress": MAILBOX},
    {"emailAddress": "not-an-email", "historyId": 1},
    {"emailAddress": MAILBOX, "historyId": "abc"},
    {"emailAddress": MAILBOX, "historyId": -5},
    {"emailAddress": MAILBOX, "historyId": True},
])
def test_invalid_notification_fields_are_rejected(payload):
    assert post(make_token(), make_envelope(data=encode_data(payload))).status_code == 400


@pytest.mark.parametrize("body", [
    {},
    {"subscription": SUBSCRIPTION},
    {"message": {"data": encode_data({"emailAddress": MAILBOX, "historyId": 1})}},
    {"message": {}, "subscription": SUBSCRIPTION},
    {"message": "text", "subscription": SUBSCRIPTION},
    [],
])
def test_missing_required_envelope_fields_are_rejected(body):
    assert post(make_token(), body).status_code == 400


# --- HTTP methods ----------------------------------------------------------------


@pytest.mark.parametrize("method", ["GET", "PUT", "PATCH", "DELETE", "OPTIONS"])
def test_unsupported_methods_are_rejected(method):
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {make_token()}")
    assert client.generic(method, URL).status_code == 405


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
def test_unsupported_methods_without_auth_are_rejected(method):
    assert APIClient().generic(method, URL).status_code in (401, 405)


# --- Isolation from the internal API -----------------------------------------------


def test_internal_api_still_requires_drf_token():
    # Adding the webhook must not open the internal API to Pub/Sub tokens.
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {make_token()}")
    assert client.get("/api/v1/users/me/").status_code == 401
