import logging

from rest_framework import permissions, status
from rest_framework.parsers import JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .authentication import PubSubPushAuthentication
from .gmail import GmailNotification, handle_gmail_notification
from .serializers import PubSubPushSerializer

logger = logging.getLogger(__name__)


class IsVerifiedPubSubPush(permissions.BasePermission):
    """Allow only requests that carried a verified Pub/Sub OIDC token."""

    def has_permission(self, request, view):
        return isinstance(request.auth, dict)


class GmailWebhookView(APIView):
    """POST /api/integrations/gmail/webhook/

    Receives Gmail change notifications pushed by Google Cloud Pub/Sub.
    Only this view uses Pub/Sub authentication; the global token
    authentication for the internal API is untouched. DRF views are
    CSRF-exempt unless SessionAuthentication is used, which it is not here.
    """

    authentication_classes = [PubSubPushAuthentication]
    permission_classes = [IsVerifiedPubSubPush]
    parser_classes = [JSONParser]
    http_method_names = ["post"]

    def post(self, request):
        serializer = PubSubPushSerializer(data=request.data)
        if not serializer.is_valid():
            logger.warning("Pub/Sub push rejected: invalid payload (%s).", ", ".join(serializer.errors))
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        message = serializer.validated_data["message"]
        data = message["data"]
        handle_gmail_notification(
            GmailNotification(
                email_address=data["emailAddress"],
                history_id=data["historyId"],
                message_id=message.get("messageId", ""),
            )
        )
        return Response({"detail": "Notification accepted."}, status=status.HTTP_200_OK)
