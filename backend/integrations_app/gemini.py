"""Google Gemini API client (google-genai SDK).

``get_client`` builds a client from ``settings.GEMINI_API_KEY``; the key is
read from the environment on the server only and never reaches the frontend.
``generate_text`` sends a prompt (text and optional PDF parts) to
``settings.GEMINI_MODEL`` and returns the response text.
"""

import logging

from django.conf import settings
from google import genai
from google.genai import errors, types

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT_MS = 60_000


# HTTP statuses worth retrying: timeouts, rate limits and server overload.
RETRYABLE_STATUSES = {408, 429, 500, 502, 503, 504}
MAX_RETRYABLE_DELAY_SECONDS = 120


class GeminiError(Exception):
    """A Gemini request failed. Messages never contain the API key.

    ``status`` is Gemini's HTTP status, or None for network errors and
    timeouts. ``retryable`` says whether trying again may succeed.
    """

    def __init__(self, message, status=None, retry_after=None):
        super().__init__(message)
        self.status = status
        # Seconds Gemini asked us to wait (429 RetryInfo), if it said.
        self.retry_after = retry_after

    @property
    def retryable(self):
        # A long retry delay means a daily quota is used up: retrying soon
        # only wastes requests.
        if self.retry_after is not None and self.retry_after > MAX_RETRYABLE_DELAY_SECONDS:
            return False
        return self.status is None or self.status in RETRYABLE_STATUSES


def _retry_after(exc):
    """Seconds from a 429's RetryInfo detail (e.g. "19186s"), or None."""
    details = exc.details if isinstance(exc.details, dict) else {}
    for item in (details.get("error") or {}).get("details") or []:
        delay = item.get("retryDelay") if isinstance(item, dict) else None
        if isinstance(delay, str) and delay.endswith("s"):
            try:
                return float(delay[:-1])
            except ValueError:
                return None
    return None


def get_client():
    """Return a Gemini client authenticated with ``GEMINI_API_KEY``.

    Raises ``GeminiError`` if the key is not configured.
    """
    api_key = settings.GEMINI_API_KEY
    if not api_key:
        raise GeminiError("GEMINI_API_KEY is not configured.", status=0)
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS),
    )


def generate_text(contents, model=None, system_instruction=None):
    """Send ``contents`` to Gemini and return the response text.

    ``contents`` is a prompt string or a list of parts (strings and
    ``types.Part`` objects such as PDFs). ``system_instruction`` sets the
    model's instructions separately from the (possibly untrusted) contents.

    Raises ``GeminiError`` if the request fails or returns no text.
    """
    model = model or settings.GEMINI_MODEL
    config = types.GenerateContentConfig(system_instruction=system_instruction) if system_instruction else None
    # Keep the client referenced for the whole request: the SDK closes its
    # HTTP connection when the Client is garbage collected.
    try:
        with get_client() as client:
            response = client.models.generate_content(model=model, contents=contents, config=config)
    except GeminiError:
        raise
    except errors.APIError as exc:
        logger.warning("Gemini request failed: status=%s model=%s", exc.code, model)
        raise GeminiError(
            f"Gemini request failed with status {exc.code}.", status=exc.code, retry_after=_retry_after(exc)
        ) from None
    except Exception as exc:  # network errors, timeouts
        logger.warning("Gemini request failed: %s model=%s", type(exc).__name__, model)
        raise GeminiError(f"Gemini request failed: {type(exc).__name__}.") from None

    text = response.text
    if not text:
        raise GeminiError("Gemini returned an empty response.", status=0)
    return text
