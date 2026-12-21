# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS dialogue
WORKDIR /app
COPY provisioner/dialogue.mjs provisioner/fastai.mjs ./provisioner/
ARG RUNTIME_UID=10001
ARG RUNTIME_GID=10001
USER ${RUNTIME_UID}:${RUNTIME_GID}
CMD ["node", "provisioner/fastai.mjs"]

FROM python:3.12-slim-bookworm AS market
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements-market.txt .
RUN python -m pip install --no-cache-dir --disable-pip-version-check --only-binary=:all: -r requirements-market.txt
COPY market/ ./market/
COPY site/ ./site/
COPY drizzle/ ./drizzle/
COPY deploy/market_server.py deploy/db_backup.py ./deploy/
ARG RUNTIME_UID=10001
ARG RUNTIME_GID=10001
RUN mkdir -p /app/local-data/market \
 && chown -R "${RUNTIME_UID}:${RUNTIME_GID}" /app/local-data \
 && chmod 0700 /app/local-data /app/local-data/market
USER ${RUNTIME_UID}:${RUNTIME_GID}
CMD ["python", "-m", "deploy.market_server"]
