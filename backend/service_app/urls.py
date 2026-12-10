from rest_framework.routers import SimpleRouter

from .views import LocationViewSet, ServiceReportViewSet

router = SimpleRouter()
router.register("locations", LocationViewSet, basename="location")
router.register("reports", ServiceReportViewSet, basename="report")

urlpatterns = router.urls
