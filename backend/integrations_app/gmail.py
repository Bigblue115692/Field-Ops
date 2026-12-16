"""Gmail notification handling.

The webhook view validates and authenticates a notification, then hands
it to ``handle_gmail_notification``, which logs it and fetches the newest
inbox message with ``retrieve_latest_email`` and turns it into a service
report with ``ingestion.process_email``.

``get_access_token`` exchanges the stored OAuth refresh token for a
short-lived Gmail API access token and caches it until shortly before it
expires.
"""

import base64
import binascii
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from email import policy
from email.message import EmailMessage
from email.parser import BytesParser
from email.utils import parseaddr, parsedate_to_datetime

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
ACCESS_TOKEN_CACHE_KEY = "integrations:gmail:access_token"
# Refresh this many seconds before Google's stated expiry, so a token is
# never handed out moments before it stops working.
TOKEN_EXPIRY_MARGIN_SECONDS = 300
TOKEN_REQUEST_TIMEOUT_SECONDS = 10


class GmailAuthError(Exception):
    """An access token could not be obtained.

    Messages never contain the client secret, refresh token or access token.
    """


def get_access_token(force_refresh=False):
    """Return a valid Gmail API access token.

    A cached token is reused until ``TOKEN_EXPIRY_MARGIN_SECONDS`` before it
    expires. Pass ``force_refresh=True`` to discard it, e.g. after the Gmail
    API rejects it with a 401.

    Raises ``GmailAuthError`` if the credentials are missing, Google cannot
    be reached, or Google refuses the refresh token.
    """
    if not force_refresh:
        token = cache.get(ACCESS_TOKEN_CACHE_KEY)
        if token:
            return token

    token, expires_in = _request_access_token()

    timeout = expires_in - TOKEN_EXPIRY_MARGIN_SECONDS
    if timeout > 0:
        cache.set(ACCESS_TOKEN_CACHE_KEY, token, timeout=timeout)
    else:
        cache.delete(ACCESS_TOKEN_CACHE_KEY)
    return token


def _request_access_token():
    """POST the refresh_token grant to Google; return ``(token, expires_in)``."""
    client_id = settings.GMAIL_CLIENT_ID
    client_secret = settings.GMAIL_CLIENT_SECRET
    refresh_token = settings.GMAIL_REFRESH_TOKEN
    missing = [
        name
        for name, value in (
            ("GMAIL_CLIENT_ID", client_id),
            ("GMAIL_CLIENT_SECRET", client_secret),
            ("GMAIL_REFRESH_TOKEN", refresh_token),
        )
        if not value
    ]
    if missing:
        logger.error("Gmail access token unavailable: %s not configured.", ", ".join(missing))
        raise GmailAuthError(f"Gmail OAuth is not configured ({', '.join(missing)} missing).")

    try:
        response = requests.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": client_id,
                "client_secret": client_secret,
                "refresh_token": refresh_token,
                "grant_type": "refresh_token",
            },
            timeout=TOKEN_REQUEST_TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        # The exception text can include the request, so log only its type.
        logger.warning("Gmail token request failed: %s.", type(exc).__name__)
        raise GmailAuthError("Could not reach Google's token endpoint.") from None

    try:
        body = response.json()
    except ValueError:
        body = None
    if not isinstance(body, dict):
        body = {}

    if response.status_code != 200:
        # Google's "error" field is a fixed code such as "invalid_grant";
        # it never echoes the credentials.
        error = body.get("error")
        error_code = error if isinstance(error, str) and error.isidentifier() else "unknown"
        logger.warning(
            "Gmail token request rejected: status=%s error=%s.", response.status_code, error_code
        )
        raise GmailAuthError(
            f"Google refused the token request (status {response.status_code}, error {error_code})."
        )

    token = body.get("access_token")
    expires_in = body.get("expires_in")
    if not isinstance(token, str) or not token:
        logger.warning("Gmail token response had no access token.")
        raise GmailAuthError("Google's token response had no access token.")
    if isinstance(expires_in, bool) or not isinstance(expires_in, int):
        logger.warning("Gmail token response had no valid expires_in.")
        raise GmailAuthError("Google's token response had no valid expiry.")

    logger.info("Gmail access token obtained (expires_in=%ss).", expires_in)
    return token, expires_in


@dataclass(frozen=True)
class GmailNotification:
    email_address: str
    history_id: str
    message_id: str = ""


def mask_email(address):
    """Return ``f***@gmail.com`` style text that is safe to log."""
    local, _, domain = address.partition("@")
    return f"{local[:1]}***@{domain}" if domain else "***"


def handle_gmail_notification(notification):
    logger.info(
        "Gmail notification accepted: mailbox=%s historyId=%s messageId=%s",
        mask_email(notification.email_address),
        notification.history_id,
        notification.message_id or "-",
    )
    # Retrieval, database and storage errors propagate: the webhook answers
    # 503 and Pub/Sub retries, which is safe because each Gmail message ID
    # is ingested only once. A rejected email is final: it stays in Gmail
    # and the reason is logged.
    from .ingestion import EmailRejected, process_email

    email_data = retrieve_latest_email()
    if email_data is None:
        return None
    try:
        return process_email(email_data)
    except EmailRejected as exc:
        logger.warning(
            "Gmail email rejected: id=%s sender=%s reason=%s",
            email_data.message_id,
            mask_email(email_data.sender_email),
            exc.reason,
        )
        return None


# --- Email retrieval ----------------------------------------------------------

GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me"
GMAIL_LIST_TIMEOUT_SECONDS = 10
# A raw message carries every attachment, so allow longer for the download.
GMAIL_GET_TIMEOUT_SECONDS = 30


class GmailAPIError(Exception):
    """The Gmail API could not be reached or returned an unusable response.

    Messages never contain tokens or email contents.
    """


@dataclass(frozen=True)
class EmailAttachment:
    filename: str
    content_type: str
    content: bytes

    @property
    def size(self):
        return len(self.content)


@dataclass(frozen=True)
class GmailEmail:
    message_id: str
    sender_email: str
    sent_at: datetime | None  # From the Date header; None if missing or invalid.
    received_at: datetime  # Gmail's internalDate (UTC).
    subject: str
    headers: list[tuple[str, str]]  # In order; names can repeat (e.g. Received).
    body: str  # text/plain, or text/html if there is no plain part.
    attachments: list[EmailAttachment]


def retrieve_latest_email():
    """Fetch and parse the newest message in the Field Ops inbox.

    Returns a ``GmailEmail``, or ``None`` if the inbox is empty. Raises
    ``GmailAuthError`` if no access token can be obtained and
    ``GmailAPIError`` if the Gmail API request or response fails.
    """
    listing = _gmail_get("messages", {"labelIds": "INBOX", "maxResults": 1}, GMAIL_LIST_TIMEOUT_SECONDS)
    messages = listing.get("messages") or []
    if not messages:
        logger.info("Gmail retrieval: inbox is empty.")
        return None
    message_id = messages[0].get("id") if isinstance(messages[0], dict) else None
    if not isinstance(message_id, str) or not message_id:
        raise GmailAPIError("Gmail message list had no message id.")

    message = _gmail_get(f"messages/{message_id}", {"format": "raw"}, GMAIL_GET_TIMEOUT_SECONDS)
    raw = message.get("raw")
    if not isinstance(raw, str) or not raw:
        raise GmailAPIError("Gmail message had no raw content.")
    try:
        raw_bytes = base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4))
        received_at = datetime.fromtimestamp(int(message["internalDate"]) / 1000, tz=timezone.utc)
    except (binascii.Error, ValueError, KeyError, TypeError, OverflowError):
        raise GmailAPIError("Gmail message could not be decoded.") from None

    email_data = _parse_raw_email(message_id, raw_bytes, received_at)
    logger.info(
        "Gmail email retrieved: id=%s sender=%s attachments=%d (%s bytes)",
        email_data.message_id,
        mask_email(email_data.sender_email),
        len(email_data.attachments),
        sum(a.size for a in email_data.attachments),
    )
    return email_data


def _gmail_get(path, params, timeout):
    return _gmail_request("get", path, timeout, params=params)


def _gmail_request(method, path, timeout, **kwargs):
    """Call the Gmail API and return its JSON body, refreshing the token once on a 401."""
    url = f"{GMAIL_API_BASE}/{path}"
    send = getattr(requests, method)
    for force_refresh in (False, True):
        token = get_access_token(force_refresh=force_refresh)
        try:
            response = send(url, headers={"Authorization": f"Bearer {token}"}, timeout=timeout, **kwargs)
        except requests.RequestException as exc:
            logger.warning("Gmail API request failed: %s.", type(exc).__name__)
            raise GmailAPIError("Could not reach the Gmail API.") from None
        if response.status_code != 401:
            break
    if response.status_code != 200:
        logger.warning("Gmail API request rejected: status=%s.", response.status_code)
        raise GmailAPIError(f"Gmail API returned status {response.status_code}.")
    try:
        body = response.json()
    except ValueError:
        body = None
    if not isinstance(body, dict):
        raise GmailAPIError("Gmail API returned an invalid response.")
    return body


# --- Sending ------------------------------------------------------------------

GMAIL_SEND_TIMEOUT_SECONDS = 15


def send_email(to, subject, body):
    """Send a plain-text email from the Field Ops mailbox; return Gmail's message ID.

    Uses ``users.messages.send``, which needs the ``gmail.send`` scope.
    Raises ``GmailAuthError`` or ``GmailAPIError`` if it was not sent.
    """
    message = EmailMessage()
    message["To"] = to
    # Header values must be one line; collapse any line breaks.
    message["Subject"] = " ".join(subject.split())
    message.set_content(body)
    raw = base64.urlsafe_b64encode(message.as_bytes()).decode()

    result = _gmail_request("post", "messages/send", GMAIL_SEND_TIMEOUT_SECONDS, json={"raw": raw})
    sent_id = result.get("id")
    if not isinstance(sent_id, str) or not sent_id:
        raise GmailAPIError("Gmail send response had no message id.")
    logger.info("Gmail email sent: id=%s to=%s", sent_id, mask_email(to))
    return sent_id


def _parse_raw_email(message_id, raw_bytes, received_at):
    msg = BytesParser(policy=policy.default).parsebytes(raw_bytes)

    sent_at = None
    if msg["Date"]:
        try:
            sent_at = parsedate_to_datetime(str(msg["Date"]))
        except (TypeError, ValueError):
            pass

    body_part = msg.get_body(preferencelist=("plain", "html"))
    attachments = [
        EmailAttachment(
            filename=part.get_filename(),
            content_type=part.get_content_type(),
            content=part.get_payload(decode=True) or b"",
        )
        for part in msg.walk()
        if not part.is_multipart() and part is not body_part and part.get_filename()
    ]

    return GmailEmail(
        message_id=message_id,
        sender_email=parseaddr(str(msg["From"] or ""))[1].lower(),
        sent_at=sent_at,
        received_at=received_at,
        subject=str(msg["Subject"] or ""),
        headers=[(name, str(value)) for name, value in msg.items()],
        body=_part_text(body_part) if body_part is not None else "",
        attachments=attachments,
    )


def _part_text(part):
    try:
        return part.get_content()
    except (LookupError, UnicodeDecodeError):  # Unknown or wrong charset.
        return (part.get_payload(decode=True) or b"").decode("utf-8", errors="replace")
