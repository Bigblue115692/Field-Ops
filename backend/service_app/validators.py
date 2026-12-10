import os

from django.core.exceptions import ValidationError


MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024  # 10 MB


def validate_pdf_attachment(file):
    """Accept only PDF files up to MAX_ATTACHMENT_SIZE."""
    if file.size > MAX_ATTACHMENT_SIZE:
        raise ValidationError("Attachments must be 10 MB or smaller.")

    if os.path.splitext(file.name)[1].lower() != ".pdf":
        raise ValidationError("Only PDF attachments are allowed.")

    # Check the file signature instead of trusting the name or content type.
    file.seek(0)
    header = file.read(5)
    file.seek(0)
    if header != b"%PDF-":
        raise ValidationError("File content is not a valid PDF.")
