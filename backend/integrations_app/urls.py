from django.urls import path

from .views import GmailWebhookView

urlpatterns = [
    path("gmail/webhook/", GmailWebhookView.as_view(), name="gmail-webhook"),
]
