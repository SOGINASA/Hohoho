# Контекст сборки — корень репозитория: docker build -f backend/Dockerfile .
# Без --target получается один образ на всё: API, собранный фронтенд и воркер (Render, Railway и т. п.).
# --target api — только API и воркер: так собирает docker-compose.yml, фронтенд там в своём контейнере.
# --target ml — помощник подарка (ml/server.py): torch, модели e5 и CLIP, ~3 ГБ. Отдельный сервис,
#   чтобы модели (~1,8 ГБ памяти) держал один процесс, а не каждый воркер gunicorn API.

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

EXPOSE 1337

CMD ["./entrypoint.sh"]

FROM python:3.11-slim AS ml
# OMP_NUM_THREADS: на общем сервере torch не забирает все ядра. MALLOC_ARENA_MAX: меньше памяти на потоки
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HOME=/opt/huggingface \
    HF_HUB_DISABLE_TELEMETRY=1 \
    HF_HUB_DISABLE_XET=1 \
    OMP_NUM_THREADS=2 \
    MALLOC_ARENA_MAX=2

WORKDIR /app/ml
# torch в сборке для CPU: без CUDA образ меньше на несколько гигабайт
RUN pip install --index-url https://download.pytorch.org/whl/cpu torch
COPY ml/requirements.txt ./
RUN pip install -r requirements.txt flask gunicorn

# Модели скачиваются при сборке, а не на первом запросе пользователя
RUN python -c "from sentence_transformers import SentenceTransformer as S; S('intfloat/multilingual-e5-small'); S('clip-ViT-B-32')"
ENV HF_HUB_OFFLINE=1

COPY ml/gift_ml ./gift_ml
COPY ml/artifacts ./artifacts
COPY ml/server.py ./
# Сломанная модель, версии библиотек или кэш моделей остановят сборку, а не деплой
RUN python server.py --check

EXPOSE 8000
# Один воркер: модели в памяти одни на все запросы
CMD ["gunicorn", "-w", "1", "--threads", "4", "-b", "0.0.0.0:8000", "--timeout", "120", "server:create_app()"]

FROM api AS allinone
COPY --from=frontend /web/dist /app/frontend/dist
