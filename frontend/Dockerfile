# Фронтенд: сборка Vite и раздача через nginx, /api проксируется на сервис backend.
# Контекст сборки — frontend/.

FROM node:22-alpine AS build
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . ./
ARG VITE_FEATURE_GIFT_ASSISTANT=false
ARG VITE_DEMO_ACCOUNTS=false
ENV VITE_API_BASE_URL=/api \
    VITE_USE_MOCKS=false \
    VITE_FEATURE_GIFT_ASSISTANT=$VITE_FEATURE_GIFT_ASSISTANT \
    VITE_DEMO_ACCOUNTS=$VITE_DEMO_ACCOUNTS
RUN npm run build

FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
EXPOSE 80
