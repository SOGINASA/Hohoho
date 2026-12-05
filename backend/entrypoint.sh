#!/bin/sh
set -e

echo "[entrypoint] Initializing database..."
flask --app app init-db

# Авто-жеребьёвка, уведомления и Telegram-бот — ровно в одном процессе
if [ "${RUN_WORKER:-true}" = "true" ]; then
  echo "[entrypoint] Starting worker..."
  (while true; do flask --app app worker || true; sleep 5; done) &
fi

echo "[entrypoint] Starting gunicorn..."
exec gunicorn -w 4 --threads 10 -b "0.0.0.0:${PORT:-5000}" --timeout 120 app:app
