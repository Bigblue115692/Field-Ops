"""Gmail notification handling.

The webhook view validates and authenticates a notification, then hands
it to ``handle_gmail_notification``. In this phase the handler only
records that the notification arrived; Gmail API retrieval (history list,
message fetch, report ingestion) connects here in the next phase.
"""

import logging
from dataclasses import dataclass

logger = logging.getLogger(__name__)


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
