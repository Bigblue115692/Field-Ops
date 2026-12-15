"""Validation of Google Pub/Sub push payloads carrying Gmail notifications.

Push envelope (payload unwrapping disabled):

    {
      "message": {
        "data": "<base64 JSON>",
        "messageId": "...",
        "publishTime": "...",
        "attributes": {...}
      },
      "subscription": "projects/<project>/subscriptions/<id>"
    }

The decoded ``data`` of a Gmail notification is
``{"emailAddress": "...", "historyId": "..."}``.
"""

import base64
import binascii
import json

from rest_framework import serializers


class GmailNotificationSerializer(serializers.Serializer):
    """The decoded ``message.data`` of a Gmail push notification."""

    emailAddress = serializers.EmailField()
    # Gmail sends historyId as a number; accept a string of digits too.
    historyId = serializers.RegexField(r"^\d{1,20}$")

    def to_internal_value(self, data):
        if isinstance(data, dict) and isinstance(data.get("historyId"), int) \
                and not isinstance(data.get("historyId"), bool):
            data = {**data, "historyId": str(data["historyId"])}
        return super().to_internal_value(data)


class PubSubMessageSerializer(serializers.Serializer):
    data = serializers.CharField(trim_whitespace=False)
    messageId = serializers.CharField(required=False, max_length=200)
    publishTime = serializers.CharField(required=False, max_length=64)
    attributes = serializers.DictField(child=serializers.CharField(allow_blank=True), required=False)

    def validate_data(self, value):
        try:
            decoded = base64.b64decode(value, validate=True)
        except (binascii.Error, ValueError):
            raise serializers.ValidationError("Message data is not valid base64.")
        try:
            payload = json.loads(decoded.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise serializers.ValidationError("Message data is not valid JSON.")

        notification = GmailNotificationSerializer(data=payload)
        if not isinstance(payload, dict) or not notification.is_valid():
            errors = notification.errors if isinstance(payload, dict) else {}
            raise serializers.ValidationError(
                errors or "Message data must be a JSON object with emailAddress and historyId."
            )
        return notification.validated_data


class PubSubPushSerializer(serializers.Serializer):
    message = PubSubMessageSerializer()
    subscription = serializers.CharField(max_length=255)
