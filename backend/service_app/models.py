from django.db import models

# Create your models here.

from django.conf import settings


class Location(models.Model):
    street_address = models.CharField(max_length=255)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=50)
    zip_code = models.CharField(max_length=10)

    def __str__(self):
        return self.street_address


class ServiceReport(models.Model):
    location = models.ForeignKey(
        Location,
        on_delete=models.PROTECT,
        related_name="reports"
    )

    technician = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="reports"
    )

    # Snapshot of the original sender, kept even if the technician's
    # registered email address is later changed.
    sender_email = models.EmailField()
    received_at = models.DateTimeField()
    report_content = models.TextField()

    # Gmail message ID of the email this report was ingested from; null for
    # reports created through the API. Unique so an email is ingested once.
    gmail_message_id = models.CharField(max_length=255, unique=True, null=True, blank=True)

    def __str__(self):
        return f"{self.location} - {self.received_at}"


class ReportAttachment(models.Model):
    report = models.ForeignKey(
        ServiceReport,
        on_delete=models.CASCADE,
        related_name="attachments"
    )

    # Stored under MEDIA_ROOT, which is not served publicly.
    file = models.FileField(upload_to="reports/%Y/%m/")

    def __str__(self):
        return self.file.name


class LocationAssignment(models.Model):
    """Grants a technician read-only access to one location's service history.

    Created when an Office Admin distributes the history to a technician;
    the unique constraint prevents duplicate assignments.
    """

    EMAIL_PENDING = "pending"
    EMAIL_SENT = "sent"
    EMAIL_FAILED = "failed"
    EMAIL_STATUS_CHOICES = [
        (EMAIL_PENDING, "Pending"),
        (EMAIL_SENT, "Sent"),
        (EMAIL_FAILED, "Failed"),
    ]

    technician = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="location_assignments",
    )
    location = models.ForeignKey(
        Location,
        on_delete=models.CASCADE,
        related_name="assignments",
    )
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="+",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    # Outcome of the most recent service history email for this assignment.
    email_status = models.CharField(max_length=10, choices=EMAIL_STATUS_CHOICES, default=EMAIL_PENDING)
    email_sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["technician", "location"], name="unique_technician_location_assignment"
            ),
        ]

    def __str__(self):
        return f"{self.technician} -> {self.location}"
