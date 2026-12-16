"""Turn a retrieved Gmail email into a ServiceReport.

``process_email`` is called by the Gmail notification handler right after
``retrieve_latest_email``. It:

1. accepts only emails whose From address Gmail authenticated (DMARC pass,
   aligned with From) and that come from a registered, active technician,
2. skips emails whose Gmail message ID was already ingested,
3. finds (or creates) the Location named in the subject,
4. validates every PDF with the same rules as the report API, and
5. creates the ServiceReport and its ReportAttachments in one transaction.

A permanent problem raises ``EmailRejected``; the email is left untouched
in Gmail and the reason is logged. Database or storage failures propagate
so the webhook answers 503 and Pub/Sub retries; the unique
``gmail_message_id`` makes the retry safe.

The subject must name the location as::

    Service Report - 123 Main St, Springfield, IL 62701
"""

import logging
import os
import re
from email.utils import getaddresses

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.db import IntegrityError, transaction

from service_app.models import Location, ReportAttachment, ServiceReport
from service_app.validators import validate_pdf_attachment

logger = logging.getLogger(__name__)

User = get_user_model()

# authserv-id Gmail writes in its own Authentication-Results header.
GMAIL_AUTHSERV_ID = "mx.google.com"

SUBJECT_PATTERN = re.compile(
    r"^\s*service\s+report\s*[-–—:]\s*"
    r"(?P<street>[^,\s][^,]{0,254}),\s*"
    r"(?P<city>[^,\s][^,]{0,99}),\s*"
    r"(?P<state>[A-Za-z]{2})\s+"
    r"(?P<zip>\d{5}(?:-\d{4})?)\s*$",
    re.IGNORECASE,
)


class EmailRejected(Exception):
    """The email cannot become a service report; ``reason`` says why.

    Reasons never contain email contents, so they are safe to log.
    """

    def __init__(self, reason):
        super().__init__(reason)
        self.reason = reason


def process_email(email_data):
    """Create a ServiceReport from a ``GmailEmail``.

    Returns the new report, or ``None`` if this Gmail message was already
    ingested. Raises ``EmailRejected`` for an unknown sender, a subject
    without a parsable location, or an attachment that fails PDF validation.
    """
    failure = _sender_authentication_failure(email_data)
    if failure:
        raise EmailRejected(f"sender authentication failed ({failure})")

    technician = _find_technician(email_data.sender_email)
    if technician is None:
        raise EmailRejected("sender is not a registered, active technician")

    if ServiceReport.objects.filter(gmail_message_id=email_data.message_id).exists():
        logger.info("Gmail email skipped: id=%s already ingested.", email_data.message_id)
        return None

    address = _parse_location(email_data.subject)
    if address is None:
        raise EmailRejected("subject does not contain a service location")

    pdfs = _validated_pdfs(email_data.attachments)

    saved_files = []
    try:
        with transaction.atomic():
            location, created = _get_or_create_location(address)
            report = ServiceReport.objects.create(
                location=location,
                technician=technician,
                sender_email=email_data.sender_email,
                received_at=email_data.received_at,
                report_content=email_data.body,
                gmail_message_id=email_data.message_id,
            )
            for pdf in pdfs:
                attachment = ReportAttachment.objects.create(report=report, file=pdf)
                saved_files.append(attachment.file.name)
    except IntegrityError:
        _delete_files(saved_files)
        # Another delivery of the same email committed first.
        if ServiceReport.objects.filter(gmail_message_id=email_data.message_id).exists():
            logger.info("Gmail email skipped: id=%s already ingested.", email_data.message_id)
            return None
        raise
    except Exception:
        # The transaction rolled back; remove files already written to disk.
        _delete_files(saved_files)
        raise

    logger.info(
        "Service report created: report=%s location=%s%s technician=%s attachments=%d gmail_id=%s",
        report.pk,
        location.pk,
        " (new)" if created else "",
        technician.pk,
        len(saved_files),
        email_data.message_id,
    )
    return report


def _sender_authentication_failure(email_data):
    """Return why the From address is not authenticated, or "" if it is.

    Only Gmail's own Authentication-Results header is trusted. Gmail adds
    it on receipt *above* every header from the sender, so it is the first
    Authentication-Results header in the message; any lower copy (which a
    sender can forge) is ignored. It must:

    - be written by Gmail (authserv-id ``mx.google.com``),
    - report ``dmarc=pass`` for ``header.from`` equal to the From domain
      (DMARC pass means SPF or DKIM passed *and* aligned with From), and
    - report a passing ``spf`` or ``dkim`` result.

    The message must also have exactly one From header with one address.
    Reasons never contain addresses or domains.
    """
    from_values = [value for name, value in email_data.headers if name.lower() == "from"]
    if len(from_values) != 1 or len(getaddresses(from_values)) != 1:
        return "message must have exactly one From address"
    from_domain = email_data.sender_email.rpartition("@")[2].lower()
    if not from_domain:
        return "From address has no domain"

    results_header = next(
        (value for name, value in email_data.headers if name.lower() == "authentication-results"),
        None,
    )
    if results_header is None:
        return "no Authentication-Results header"
    authserv_id, results = _parse_authentication_results(results_header)
    if authserv_id != GMAIL_AUTHSERV_ID:
        return "Authentication-Results header was not added by Gmail"

    dmarc = results.get("dmarc", [])
    if not any(r["result"] == "pass" for r in dmarc):
        return "DMARC did not pass"
    if not any(r["result"] == "pass" and r["props"].get("header.from") == from_domain for r in dmarc):
        return "DMARC result is not for the From domain"
    if not any(r["result"] == "pass" for method in ("spf", "dkim") for r in results.get(method, [])):
        return "neither SPF nor DKIM passed"
    return ""


def _parse_authentication_results(value):
    """Parse an RFC 8601 header into ``(authserv_id, {method: [results]})``.

    Each result is ``{"result": "pass", "props": {"header.from": "..."}}``;
    names and values are lowercased.
    """
    text = " ".join(str(value).split())
    # Drop (comments), innermost first; they may contain ';' or '='.
    while True:
        stripped = re.sub(r"\([^()]*\)", " ", text)
        if stripped == text:
            break
        text = stripped
    parts = [p.strip() for p in text.split(";")]
    # authserv-id may be followed by a version number: "mx.google.com 1".
    authserv_id = parts[0].split()[0].lower() if parts[0] else ""
    results = {}
    for part in parts[1:]:
        tokens = part.split()
        if not tokens or "=" not in tokens[0]:
            continue
        method, _, result = tokens[0].partition("=")
        props = {}
        for token in tokens[1:]:
            key, sep, val = token.partition("=")
            if sep:
                props[key.lower()] = val.strip('"').lower()
        results.setdefault(method.lower(), []).append({"result": result.lower(), "props": props})
    return authserv_id, results


def _find_technician(sender_email):
    if not sender_email:
        return None
    # Same definition of a technician as the report API: not staff, not superuser.
    return User.objects.filter(
        email__iexact=sender_email.strip(),
        is_active=True,
        is_staff=False,
        is_superuser=False,
    ).first()


def _parse_location(subject):
    match = SUBJECT_PATTERN.match(subject or "")
    if match is None:
        return None
    clean = lambda value: " ".join(value.split())  # noqa: E731 - collapse whitespace
    return {
        "street_address": clean(match["street"]),
        "city": clean(match["city"]),
        "state": match["state"].upper(),
        "zip_code": match["zip"],
    }


def _get_or_create_location(address):
    location = (
        Location.objects.filter(
            street_address__iexact=address["street_address"],
            city__iexact=address["city"],
            state__iexact=address["state"],
            zip_code=address["zip_code"],
        )
        .order_by("pk")
        .first()
    )
    if location is not None:
        return location, False
    return Location.objects.create(**address), True


def _validated_pdfs(attachments):
    """Return the PDF attachments as files, validated like API uploads.

    Attachments that are neither named .pdf nor typed application/pdf (for
    example signature images) are ignored. Any PDF that fails validation
    rejects the whole email.
    """
    pdfs = []
    for attachment in attachments:
        # Keep only the base name: an email can claim any path.
        name = os.path.basename((attachment.filename or "").replace("\\", "/")).strip()
        is_pdf = name.lower().endswith(".pdf") or attachment.content_type == "application/pdf"
        if not is_pdf:
            continue
        if not name:
            raise EmailRejected("a PDF attachment has no file name")
        pdf = ContentFile(attachment.content, name=name)
        try:
            validate_pdf_attachment(pdf)
        except ValidationError as exc:
            raise EmailRejected(f"invalid PDF attachment ({' '.join(exc.messages)})") from None
        pdfs.append(pdf)
    return pdfs


def _delete_files(names):
    storage = ReportAttachment._meta.get_field("file").storage
    for name in names:
        try:
            storage.delete(name)
        except OSError:
            logger.warning("Could not remove orphaned attachment file after a failed ingestion.")
