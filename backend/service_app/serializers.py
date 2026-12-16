import os

from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers

from .models import Location, LocationAssignment, ReportAttachment, ServiceReport
from .validators import validate_pdf_attachment

User = get_user_model()


class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = ["id", "street_address", "city", "state", "zip_code"]


class ReportAttachmentSerializer(serializers.ModelSerializer):
    # Only the file name is exposed; secure retrieval is a later phase.
    filename = serializers.SerializerMethodField()

    class Meta:
        model = ReportAttachment
        fields = ["id", "filename"]

    def get_filename(self, obj):
        return os.path.basename(obj.file.name)


class ServiceReportSerializer(serializers.ModelSerializer):
    technician = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_staff=False, is_superuser=False),
        allow_null=True,
        required=False,
    )
    sender_email = serializers.EmailField(required=False)
    attachments = ReportAttachmentSerializer(many=True, read_only=True)
    # New files are appended to the report's existing attachments.
    attachment_files = serializers.ListField(
        child=serializers.FileField(validators=[validate_pdf_attachment]),
        write_only=True,
        required=False,
    )

    class Meta:
        model = ServiceReport
        fields = [
            "id",
            "location",
            "technician",
            "sender_email",
            "received_at",
            "report_content",
            "attachments",
            "attachment_files",
        ]

    def validate(self, attrs):
        # Default the sender snapshot to the technician's current email.
        if self.instance is None and not attrs.get("sender_email"):
            technician = attrs.get("technician")
            if technician is None:
                raise serializers.ValidationError(
                    {"sender_email": "Provide sender_email or a technician."}
                )
            attrs["sender_email"] = technician.email
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        files = validated_data.pop("attachment_files", [])
        report = ServiceReport.objects.create(**validated_data)
        self._save_attachments(report, files)
        return report

    @transaction.atomic
    def update(self, instance, validated_data):
        files = validated_data.pop("attachment_files", [])
        instance = super().update(instance, validated_data)
        self._save_attachments(instance, files)
        return instance

    def _save_attachments(self, report, files):
        for f in files:
            ReportAttachment.objects.create(report=report, file=f)


class LocationAssignmentSerializer(serializers.ModelSerializer):
    technician = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True, is_staff=False, is_superuser=False),
        error_messages={"does_not_exist": "Select an active, registered technician."},
    )
    location = serializers.PrimaryKeyRelatedField(
        queryset=Location.objects.all(),
        error_messages={"does_not_exist": "Select an existing location."},
    )

    class Meta:
        model = LocationAssignment
        fields = ["id", "technician", "location", "assigned_by", "created_at", "email_status", "email_sent_at"]
        read_only_fields = ["assigned_by", "created_at", "email_status", "email_sent_at"]
        # An existing assignment is reused and its email resent, so the
        # unique (technician, location) pair is not a validation error.
        validators = []
