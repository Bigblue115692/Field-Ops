"""Tests for integrations_app.gmail.get_access_token (OAuth refresh_token grant).

requests.post is replaced with a fake, so no request leaves the test run.
The credentials below are synthetic.
"""

import logging

import pytest
import requests
from django.core.cache import cache

from integrations_app import gmail
from integrations_app.gmail import (
    ACCESS_TOKEN_CACHE_KEY,
    GOOGLE_TOKEN_URL,
    TOKEN_EXPIRY_MARGIN_SECONDS,
    GmailAuthError,
    get_access_token,
)

CLIENT_ID = "test-client-id.apps.googleusercontent.com"
CLIENT_SECRET = "test-client-secret-value"
REFRESH_TOKEN = "test-refresh-token-value"
ACCESS_TOKEN = "test-access-token-value"
SECRETS = (CLIENT_SECRET, REFRESH_TOKEN, ACCESS_TOKEN)


class FakeResponse:
    def __init__(self, status_code=200, body=None, json_error=False):
        self.status_code = status_code
        self._body = body
        self._json_error = json_error

    def json(self):
        if self._json_error:
            raise ValueError("not JSON")
        return self._body


@pytest.fixture(autouse=True)
def oauth_settings(settings):
    settings.GMAIL_CLIENT_ID = CLIENT_ID
    settings.GMAIL_CLIENT_SECRET = CLIENT_SECRET
    settings.GMAIL_REFRESH_TOKEN = REFRESH_TOKEN


@pytest.fixture
def token_endpoint(monkeypatch):
    """Fake Google's token endpoint; set ``.response`` or ``.error`` per test."""

    class Endpoint:
        calls = []
        response = FakeResponse(
            body={"access_token": ACCESS_TOKEN, "expires_in": 3599, "token_type": "Bearer"}
        )
        error = None

    def fake_post(url, data=None, timeout=None, **kwargs):
        Endpoint.calls.append({"url": url, "data": data, "timeout": timeout, **kwargs})
        if Endpoint.error is not None:
            raise Endpoint.error
        return Endpoint.response

    Endpoint.calls = []
    monkeypatch.setattr(gmail.requests, "post", fake_post)
    return Endpoint


def assert_no_secrets(text):
    for secret in SECRETS:
        assert secret not in text


# --- Success and request shape -----------------------------------------------


def test_returns_access_token(token_endpoint):
    assert get_access_token() == ACCESS_TOKEN


def test_posts_refresh_token_grant_to_google(token_endpoint):
    get_access_token()

    assert len(token_endpoint.calls) == 1
    call = token_endpoint.calls[0]
    assert call["url"] == GOOGLE_TOKEN_URL == "https://oauth2.googleapis.com/token"
    assert call["data"] == {
        "client_id": CLIENT_ID,
        "client_secret": CLIENT_SECRET,
        "refresh_token": REFRESH_TOKEN,
        "grant_type": "refresh_token",
    }
    assert call["timeout"]  # never wait forever on Google


# --- Caching -----------------------------------------------------------------


def test_token_is_cached_between_calls(token_endpoint):
    assert get_access_token() == ACCESS_TOKEN
    assert get_access_token() == ACCESS_TOKEN
    assert len(token_endpoint.calls) == 1


def test_cache_expires_before_google_expiry(token_endpoint, monkeypatch):
    stored = {}
    real_set = cache.set

    def spy_set(key, value, timeout=None, **kwargs):
        stored[key] = timeout
        return real_set(key, value, timeout=timeout, **kwargs)

    monkeypatch.setattr(gmail.cache, "set", spy_set)

    get_access_token()

    assert stored[ACCESS_TOKEN_CACHE_KEY] == 3599 - TOKEN_EXPIRY_MARGIN_SECONDS


def test_new_token_is_requested_once_cached_token_expires(token_endpoint):
    get_access_token()
    cache.delete(ACCESS_TOKEN_CACHE_KEY)  # what expiry of the cache entry does
    token_endpoint.response = FakeResponse(body={"access_token": "second-token", "expires_in": 3599})

    assert get_access_token() == "second-token"
    assert len(token_endpoint.calls) == 2


def test_force_refresh_bypasses_and_replaces_cache(token_endpoint):
    get_access_token()
    token_endpoint.response = FakeResponse(body={"access_token": "fresh-token", "expires_in": 3599})

    assert get_access_token(force_refresh=True) == "fresh-token"
    assert get_access_token() == "fresh-token"
    assert len(token_endpoint.calls) == 2


def test_token_expiring_within_margin_is_returned_but_not_cached(token_endpoint):
    token_endpoint.response = FakeResponse(
        body={"access_token": ACCESS_TOKEN, "expires_in": TOKEN_EXPIRY_MARGIN_SECONDS}
    )

    assert get_access_token() == ACCESS_TOKEN
    assert cache.get(ACCESS_TOKEN_CACHE_KEY) is None


# --- Configuration errors ----------------------------------------------------


@pytest.mark.parametrize(
    "setting_name", ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN"]
)
def test_missing_credential_raises_without_calling_google(settings, token_endpoint, setting_name):
    setattr(settings, setting_name, "")

    with pytest.raises(GmailAuthError) as excinfo:
        get_access_token()

    assert setting_name in str(excinfo.value)
    assert token_endpoint.calls == []


# --- Google / network errors -------------------------------------------------


@pytest.mark.parametrize(
    "status_code, body, expected_code",
    [
        (400, {"error": "invalid_grant", "error_description": "Token has been expired or revoked."}, "invalid_grant"),
        (401, {"error": "invalid_client"}, "invalid_client"),
        (500, None, "unknown"),
    ],
)
def test_rejected_request_raises_and_caches_nothing(token_endpoint, status_code, body, expected_code):
    token_endpoint.response = FakeResponse(status_code=status_code, body=body)

    with pytest.raises(GmailAuthError) as excinfo:
        get_access_token()

    assert f"status {status_code}" in str(excinfo.value)
    assert expected_code in str(excinfo.value)
    assert cache.get(ACCESS_TOKEN_CACHE_KEY) is None


def test_error_code_from_google_is_not_echoed_unless_plain(token_endpoint):
    token_endpoint.response = FakeResponse(status_code=400, body={"error": "<script>x</script>"})

    with pytest.raises(GmailAuthError) as excinfo:
        get_access_token()

    assert "<script>" not in str(excinfo.value)


@pytest.mark.parametrize(
    "error", [requests.ConnectionError("down"), requests.Timeout("slow")]
)
def test_network_failure_raises_gmail_auth_error(token_endpoint, error):
    token_endpoint.error = error

    with pytest.raises(GmailAuthError, match="Could not reach"):
        get_access_token()


@pytest.mark.parametrize(
    "response",
    [
        FakeResponse(json_error=True),
        FakeResponse(body=["not", "an", "object"]),
        FakeResponse(body={"expires_in": 3599}),
        FakeResponse(body={"access_token": "", "expires_in": 3599}),
        FakeResponse(body={"access_token": ACCESS_TOKEN}),
        FakeResponse(body={"access_token": ACCESS_TOKEN, "expires_in": "3599"}),
        FakeResponse(body={"access_token": ACCESS_TOKEN, "expires_in": True}),
    ],
)
def test_malformed_success_response_raises(token_endpoint, response):
    token_endpoint.response = response

    with pytest.raises(GmailAuthError):
        get_access_token()
    assert cache.get(ACCESS_TOKEN_CACHE_KEY) is None


# --- No secrets in logs or errors --------------------------------------------


def test_success_logs_contain_no_secrets(token_endpoint, caplog):
    with caplog.at_level(logging.DEBUG, logger="integrations_app"):
        get_access_token()

    assert "Gmail access token obtained" in caplog.text
    assert_no_secrets(caplog.text)


def test_failure_logs_and_errors_contain_no_secrets(token_endpoint, caplog):
    token_endpoint.response = FakeResponse(
        status_code=400,
        body={"error": "invalid_grant", "error_description": f"bad {REFRESH_TOKEN}"},
    )

    with caplog.at_level(logging.DEBUG, logger="integrations_app"):
        with pytest.raises(GmailAuthError) as excinfo:
            get_access_token()

    assert_no_secrets(caplog.text)
    assert_no_secrets(str(excinfo.value))


def test_network_error_text_is_not_logged(token_endpoint, caplog):
    token_endpoint.error = requests.ConnectionError(f"failed sending {CLIENT_SECRET}")

    with caplog.at_level(logging.DEBUG, logger="integrations_app"):
        with pytest.raises(GmailAuthError) as excinfo:
            get_access_token()

    assert_no_secrets(caplog.text)
    assert_no_secrets(str(excinfo.value))
    assert excinfo.value.__cause__ is None
