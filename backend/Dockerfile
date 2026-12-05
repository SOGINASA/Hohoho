# Контекст сборки — корень репозитория: docker build -f backend/Dockerfile .
# Без --target получается один образ на всё: API, собранный фронтенд и воркер (Render, Railway и т. п.).
# --target api — только API и воркер: так собирает docker-compose.yml, фронтенд там в своём контейнере.

FROM node:22-alpine AS frontend
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ARG VITE_FEATURE_GIFT_ASSISTANT=false
ENV VITE_API_BASE_URL=/api \
    VITE_USE_MOCKS=false \
    VITE_FEATURE_GIFT_ASSISTANT=$VITE_FEATURE_GIFT_ASSISTANT
RUN npm run build

FROM python:3.11-slim AS api
# production: без своих SECRET_KEY и JWT_SECRET_KEY приложение не запустится
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FLASK_ENV=production

WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt gunicorn

COPY backend/ ./
COPY ml/gift_ml /app/ml/gift_ml
COPY ml/artifacts /app/ml/artifacts

RUN sed -i 's/\r$//' entrypoint.sh && chmod +x entrypoint.sh

EXPOSE 5000

CMD ["./entrypoint.sh"]

FROM api AS allinone
COPY --from=frontend /web/dist /app/frontend/dist
