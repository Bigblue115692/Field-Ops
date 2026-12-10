from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import LoginView, LogoutView, MeView, TechnicianViewSet

router = SimpleRouter()
router.register("users", TechnicianViewSet, basename="user")

# users/me/ must come before the router so "me" is not treated as an id.
urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("users/me/", MeView.as_view(), name="users-me"),
] + router.urls
