"""Authentication for Google Cloud Pub/Sub authenticated push delivery.

Pub/Sub signs every push request with a Google-issued OIDC token in the
``Authorization: Bearer <jwt>`` header. The token is verified for:

- signature (against Google's published certificates),
- expiration and issued-at time,
- issuer (``accounts.google.com``),
- audience (``PUBSUB_PUSH_AUDIENCE``),
- service account identity (``PUBSUB_PUSH_SERVICE_ACCOUNT``, verified email).

Verification fails closed: if either setting is missing, every request
is rejected.
"""

import logging

from django.conf import settings
from django.contrib.auth.models import AnonymousUser
from google.auth import exceptions as google_exceptions
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework import authentication, exceptions, status

logger = logging.getLogger(__name__)

GOOGLE_ISSUERS = ("accounts.google.com", "https://accounts.google.com")


class PubSubVerificationUnavailable(exceptions.APIException):
    """Google's signing certificates could not be fetched (retryable)."""

    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Token verification is temporarily unavailable."
    default_code = "verification_unavailable"


class PubSubPushAuthentication(authentication.BaseAuthentication):
    """Authenticate a Pub/Sub push request by its Google-signed OIDC token.

    On success ``request.user`` is anonymous (Pub/Sub is not a Field Ops
    user) and ``request.auth`` holds the verified token claims.
    """

    keyword = "Bearer"

    def authenticate(self, request):
        header = authentication.get_authorization_header(request).split()
        if not header:
            return None  # Permission check turns this into a 401.
        if header[0].lower() != self.keyword.lower().encode() or len(header) != 2:
            raise exceptions.AuthenticationFailed("Invalid authorization header.")

        audience = settings.PUBSUB_PUSH_AUDIENCE
        service_account = settings.PUBSUB_PUSH_SERVICE_ACCOUNT
        if not audience or not service_account:
            logger.error(
                "Pub/Sub push rejected: PUBSUB_PUSH_AUDIENCE or "
                "PUBSUB_PUSH_SERVICE_ACCOUNT is not configured."
            )
            raise exceptions.AuthenticationFailed("Invalid token.")

        try:
            token = header[1].decode("ascii")
            claims = id_token.verify_oauth2_token(
                token, google_requests.Request(), audience=audience
            )
        except google_exceptions.TransportError:
            logger.warning("Pub/Sub push: could not fetch Google signing certificates.")
            raise PubSubVerificationUnavailable()
        except (ValueError, UnicodeDecodeError, google_exceptions.GoogleAuthError) as exc:
            # The exception names the failed check (expired, audience, ...)
            # but never contains the token itself.
            logger.warning("Pub/Sub push rejected: token verification failed (%s).", type(exc).__name__)
            raise exceptions.AuthenticationFailed("Invalid token.")

        # verify_oauth2_token already checks the issuer; keep an explicit
        # check so a library change cannot silently drop it.
        if claims.get("iss") not in GOOGLE_ISSUERS:
            logger.warning("Pub/Sub push rejected: unexpected token issuer.")
            raise exceptions.AuthenticationFailed("Invalid token.")

        if claims.get("email") != service_account or claims.get("email_verified") is not True:
            logger.warning("Pub/Sub push rejected: token is not from the expected service account.")
            raise exceptions.AuthenticationFailed("Invalid token.")

        return (AnonymousUser(), claims)

    def authenticate_header(self, request):
        return self.keyword
