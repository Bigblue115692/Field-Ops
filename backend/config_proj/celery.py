"""Celery application. Settings are read from Django settings (CELERY_*).

Start a worker with:  celery -A config_proj worker --loglevel=info
"""

import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config_proj.settings")

app = Celery("config_proj")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()
