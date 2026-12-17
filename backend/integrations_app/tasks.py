"""Celery tasks for the integrations app."""

import logging

from celery import shared_task

from . import summaries
from .gemini import GeminiError

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3)
def generate_location_summary(self, location_id, fingerprint):
    """Generate a location's AI service history summary and cache it.

    Temporary Gemini errors (503/504 under load, rate limits, timeouts) are
    retried. After the last attempt, or on a permanent error, the summary is
    marked failed for a short while. The lock taken by
    ``summaries.request_summary`` is kept across retries and released once
    the task is finished.

    The task only reads reports and attachments; it never changes them.
    """
    retrying = False
    try:
        summaries.generate_and_store(location_id, fingerprint)
    except GeminiError as exc:
        if exc.retryable and self.request.retries < self.max_retries:
            retrying = True
            logger.info("Retrying summary generation: location=%s attempt=%s", location_id, self.request.retries + 1)
            # Back off 15 s, 30 s, 60 s.
            raise self.retry(exc=exc, countdown=15 * 2**self.request.retries)
        logger.warning("Summary generation failed: location=%s (%s)", location_id, exc)
        summaries.mark_failed(location_id, fingerprint, retry_after=exc.retry_after)
    except Exception:
        logger.exception("Summary generation failed: location=%s", location_id)
        summaries.mark_failed(location_id, fingerprint)
        raise
    finally:
        if not retrying:
            summaries.release_lock(location_id, fingerprint)
