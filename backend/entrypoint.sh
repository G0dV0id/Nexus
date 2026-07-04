#!/bin/sh
set -e

cd /app

echo "Running Alembic migrations..."
alembic upgrade head

echo "Starting Nexus API..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4 --proxy-headers
