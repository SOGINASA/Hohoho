#!/bin/sh
set -e

echo "[entrypoint] Initializing database..."
flask --app app init-db

echo "[entrypoint] Starting gunicorn..."
exec gunicorn -w 4 --threads 10 -b 0.0.0.0:5000 --timeout 120 app:app
