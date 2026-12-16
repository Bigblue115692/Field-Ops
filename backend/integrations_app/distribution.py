"""Service history distribution: email a technician the link to a location's history.

The email holds only the job site address and the link. The link opens the
existing technician service history page, which requires the technician to
sign in; the backend then serves only locations assigned to them.
"""

from urllib.parse import urlencode

from django.conf import settings

from .gmail import send_email


def format_address(location):
    address = f"{location.street_address}, {location.city}, {location.state} {location.zip_code}"
    return " ".join(address.split())


def service_history_link(location):
    base = settings.FIELD_OPS_APP_URL.rstrip("/")
    return f"{base}/service-history?{urlencode({'location': location.pk})}"


def send_service_history_email(technician, location):
    """Email the technician the location's address and history link.

    Returns Gmail's message ID. Raises ``GmailAuthError`` or ``GmailAPIError``
    if the email was not sent.
    """
    address = format_address(location)
    body = (
        "Hello,\n\n"
        "You have been assigned to the following job site:\n\n"
        f"    {address}\n\n"
        "View the complete service history for this location here:\n\n"
        f"    {service_history_link(location)}\n\n"
        "Sign in with your Field Ops account to open it. The link works only for "
        "your account; please do not forward it.\n\n"
        "- Field Ops\n"
    )
    return send_email(technician.email, f"Service history: {address}", body)
