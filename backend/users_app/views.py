from django.contrib.auth import get_user_model
from rest_framework import mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .permissions import IsOfficeAdmin
from .serializers import (
    LoginSerializer,
    PasswordChangeSerializer,
    TechnicianCreateSerializer,
    TechnicianUpdateSerializer,
    UserSerializer,
)

User = get_user_model()


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key, "user": UserSerializer(user).data})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        request.auth.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = PasswordChangeSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Rotate the token so any other sessions are signed out.
        Token.objects.filter(user=user).delete()
        token = Token.objects.create(user=user)
        return Response({"token": token.key, "user": UserSerializer(user).data})


class TechnicianViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Office admin management of technician accounts."""

    permission_classes = [IsOfficeAdmin]
    http_method_names = ["get", "post", "patch", "head", "options"]
    # Admin accounts are not manageable through this API.
    queryset = User.objects.filter(is_staff=False, is_superuser=False).order_by("id")

    def get_serializer_class(self):
        if self.action == "create":
            return TechnicianCreateSerializer
        if self.action == "partial_update":
            return TechnicianUpdateSerializer
        return UserSerializer

    def perform_update(self, serializer):
        user = serializer.save()
        # Deactivation or a password reset revokes existing tokens.
        if not user.is_active or "password" in serializer.validated_data:
            Token.objects.filter(user=user).delete()
