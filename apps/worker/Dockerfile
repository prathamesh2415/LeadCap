# Build from the **repo root** (not apps/worker):
#   docker build -f apps/worker/Dockerfile .
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

WORKDIR /app

COPY packages/shared/criteria.json /app/packages/shared/criteria.json
COPY apps/worker /app/apps/worker

WORKDIR /app/apps/worker

RUN pip install --no-cache-dir -r requirements.txt \
    && cp /app/packages/shared/criteria.json /app/apps/worker/criteria.json

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:%s/health' % __import__('os').environ.get('PORT','8000'))"

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
