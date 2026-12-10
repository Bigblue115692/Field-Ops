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
