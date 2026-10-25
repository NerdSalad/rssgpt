"""
Gunicorn config for the RSS-GPT API (copied to /etc/rssgpt/gunicorn.conf.py).

  gunicorn -c /etc/rssgpt/gunicorn.conf.py backend.main:app
"""

import os

bind = os.getenv("GUNICORN_BIND", "127.0.0.1:8000")
# Each worker loads the retrieval stack into memory, so the count follows RAM,
# not CPUs: 3 is right for a 4 GB server, 2 for 2 GB.
workers = int(os.getenv("WEB_CONCURRENCY", "3"))
worker_class = "uvicorn.workers.UvicornWorker"
# A post with live web research and history research takes 30-90 s.
timeout = int(os.getenv("GUNICORN_TIMEOUT", "300"))
graceful_timeout = int(os.getenv("GUNICORN_GRACEFUL_TIMEOUT", "60"))
keepalive = int(os.getenv("GUNICORN_KEEPALIVE", "5"))
accesslog = "-"
errorlog = "-"
capture_output = True
