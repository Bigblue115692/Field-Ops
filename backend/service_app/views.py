import logging
import os

from django.db import transaction
from django.db.models import ProtectedError
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from integrations_app import summaries
from integrations_app.distribution import send_service_history_email
from integrations_app.gmail import GmailAPIError, GmailAuthError
from users_app.permissions import IsOfficeAdmin

from .models import Location, LocationAssignment, ServiceReport
from .permissions import IsOfficeAdminOrAssignedTechnician
from .serializers import LocationAssignmentSerializer, LocationSerializer, ServiceReportSerializer

logger = logging.getLogger(__name__)


def _decimal_id(value):
    return int(value) if isinstance(value, str) and value.isdecimal() else None


# Office Admins have full access. Technicians may only read the locations,
# reports and attachments of locations assigned to them (LocationAssignment).

class LocationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOfficeAdminOrAssignedTechnician]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    serializer_class = LocationSerializer
    # Set per action: only the summary action is throttled (see below).
    throttle_scope = None

    def get_queryset(self):
        queryset = Location.objects.order_by("id")
        if not self.request.user.is_staff:
            queryset = queryset.filter(assignments__technician=self.request.user)
        return queryset

    def technician_location_id(self, request):
        # Technicians may retrieve an assigned location and its AI summary,
        # never list locations.
        if self.action in ("retrieve", "summary"):
            return _decimal_id(self.kwargs.get("pk"))
        return None

    @action(
        detail=True,
        methods=["get"],
        url_path="summary",
        url_name="summary",
        throttle_classes=[ScopedRateThrottle],
        throttle_scope="summary",
    )
    def summary(self, request, pk=None):
        """GET /api/v1/locations/<id>/summary/: AI summary of the service history.

        200 ready (with the summary) or empty (no reports); 202 pending
        (generation queued, poll again); 503 failed (try again shortly).
        """
        location = self.get_object()
        summary_status, data = summaries.request_summary(location)
        if summary_status == summaries.STATUS_READY:
            return Response({"status": summary_status, **data})
        if summary_status == summaries.STATUS_PENDING:
            return Response({"status": summary_status}, status=status.HTTP_202_ACCEPTED)
        if summary_status == summaries.STATUS_FAILED:
            return Response(
                {"status": summary_status, "detail": "The AI summary is unavailable right now. Try again shortly."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"status": summary_status})

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Location has service reports and cannot be deleted."},
                status=status.HTTP_409_CONFLICT,
            )


class ServiceReportViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOfficeAdminOrAssignedTechnician]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    serializer_class = ServiceReportSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        queryset = ServiceReport.objects.prefetch_related("attachments").order_by(
            "-received_at", "-id"
        )
        location = self.request.query_params.get("location")
        if location is not None:
            if not location.isdecimal():
                raise ValidationError({"location": "Must be a location id."})
            queryset = queryset.filter(location_id=location)
        if not self.request.user.is_staff:
            queryset = queryset.filter(location__assignments__technician=self.request.user)
        return queryset

    def technician_location_id(self, request):
        # Technicians may list one assigned location's reports
        # (?location=<id>) and open those reports and their attachments.
        if self.action == "list":
            return _decimal_id(request.query_params.get("location"))
        if self.action in ("retrieve", "attachment"):
            report_id = _decimal_id(self.kwargs.get("pk"))
            if report_id is None:
                return None
            return (
                ServiceReport.objects.filter(pk=report_id).values_list("location_id", flat=True).first()
            )
        return None

    @action(detail=True, methods=["get"], url_path=r"attachments/(?P<attachment_id>\d+)", url_name="attachment")
    def attachment(self, request, pk=None, attachment_id=None):
        """Stream one PDF attachment to an admin or an assigned technician."""
        report = self.get_object()
        attachment = report.attachments.filter(pk=attachment_id).first()
        if attachment is None:
            raise Http404
        try:
            pdf = attachment.file.open("rb")
        except FileNotFoundError:
            logger.warning("Attachment file missing from storage: attachment=%s", attachment.pk)
            raise Http404
        response = FileResponse(
            pdf, content_type="application/pdf", filename=os.path.basename(attachment.file.name)
        )
        response["Cache-Control"] = "private, no-store"
        return response

    def perform_destroy(self, instance):
        files = [a.file for a in instance.attachments.all()]
        instance.delete()
        # Remove stored files only once the database delete has committed.
        transaction.on_commit(lambda: [f.delete(save=False) for f in files])


class LocationAssignmentView(APIView):
    """POST /api/v1/assignments/: assign a technician to a location and email
    them the location's service history link.

    An existing assignment is reused (no duplicate) and the email is sent
    again. The response reports both the assignment and the email outcome;
    a failed email returns 502 and is never reported as success.
    """

    permission_classes = [IsOfficeAdmin]

    def post(self, request):
        serializer = LocationAssignmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        technician = serializer.validated_data["technician"]
        location = serializer.validated_data["location"]

        assignment, created = LocationAssignment.objects.get_or_create(
            technician=technician, location=location, defaults={"assigned_by": request.user}
        )

        try:
            send_service_history_email(technician, location)
        except (GmailAuthError, GmailAPIError) as exc:
            assignment.email_status = LocationAssignment.EMAIL_FAILED
            assignment.save(update_fields=["email_status"])
            logger.warning(
                "Service history email failed: assignment=%s location=%s technician=%s (%s)",
                assignment.pk, location.pk, technician.pk, exc,
            )
            return Response(
                {
                    "detail": f"{technician.email} was assigned to this location, but the email could "
                    "not be sent. Try again to resend it.",
                    "created": created,
                    "email_status": assignment.email_status,
                    "assignment": LocationAssignmentSerializer(assignment).data,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        assignment.email_status = LocationAssignment.EMAIL_SENT
        assignment.email_sent_at = timezone.now()
        assignment.save(update_fields=["email_status", "email_sent_at"])
        logger.info(
            "Service history sent: assignment=%s location=%s technician=%s new=%s",
            assignment.pk, location.pk, technician.pk, created,
        )
        return Response(
            {
                "detail": (
                    f"Service history sent to {technician.email}."
                    if created
                    else f"{technician.email} was already assigned; the service history email was sent again."
                ),
                "created": created,
                "email_status": assignment.email_status,
                "assignment": LocationAssignmentSerializer(assignment).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )
