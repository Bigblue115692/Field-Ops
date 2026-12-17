"""Gunicorn settings for production (docker-compose.prod.yml).

One worker process with several threads by default: login throttling and the
cached Gmail access token use Django's in-process cache, so extra worker
processes would each keep their own copy (a separate login rate limit per
process). The workload is mostly waiting on PostgreSQL and Google APIs, which
threads handle well. Raise GUNICORN_THREADS for more concurrency.
"""

import os

bind = "0.0.0.0:8000"
workers = int(os.environ.get("GUNICORN_WORKERS", "1"))
threads = int(os.environ.get("GUNICORN_THREADS", "8"))
worker_class = "gthread"
# Above the Pub/Sub push deadline and Gmail/Gemini request times; Nginx
# proxy_read_timeout matches it.
timeout = 60
graceful_timeout = 30
keepalive = 5
# Recycle the worker periodically to bound memory growth.
max_requests = 1000
max_requests_jitter = 100
# Logs go to the container's stdout/stderr (docker compose logs backend).
accesslog = "-"
errorlog = "-"
loglevel = "info"
