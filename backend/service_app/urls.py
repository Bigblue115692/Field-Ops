from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import LocationAssignmentView, LocationViewSet, ServiceReportViewSet

router = SimpleRouter()
router.register("locations", LocationViewSet, basename="location")
router.register("reports", ServiceReportViewSet, basename="report")

urlpatterns = [
    path("assignments/", LocationAssignmentView.as_view(), name="assignments"),
] + router.urls
