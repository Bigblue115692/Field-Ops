from django.db import transaction
from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from users_app.permissions import IsOfficeAdmin

from .models import Location, ServiceReport
from .serializers import LocationSerializer, ServiceReportSerializer


# Technicians have no access to these endpoints until assignment-based
# authorization arrives with the Calendar integration.

class LocationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOfficeAdmin]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    queryset = Location.objects.order_by("id")
    serializer_class = LocationSerializer

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Location has service reports and cannot be deleted."},
                status=status.HTTP_409_CONFLICT,
            )


class ServiceReportViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOfficeAdmin]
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
        return queryset

    def perform_destroy(self, instance):
        files = [a.file for a in instance.attachments.all()]
        instance.delete()
        # Remove stored files only once the database delete has committed.
        transaction.on_commit(lambda: [f.delete(save=False) for f in files])
