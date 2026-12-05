#!/usr/bin/env bash
# Выполняется на сервере из папки приложения; запускает его GitHub Actions.
#   BACKEND_IMAGE=... FRONTEND_IMAGE=... [ML_IMAGE=... GIFT_ASSISTANT=true] ./deploy.sh
# GIFT_ASSISTANT=true запускает сервис ml (помощник подарка, ~1,8 ГБ памяти), false — останавливает его.
set -euo pipefail
cd "$(dirname "$0")"

: "${BACKEND_IMAGE:?не задан BACKEND_IMAGE}"
: "${FRONTEND_IMAGE:?не задан FRONTEND_IMAGE}"
gift_assistant=${GIFT_ASSISTANT:-false}
if [ "$gift_assistant" = "true" ] && [ -z "${ML_IMAGE:-}" ]; then
  echo "Помощник подарка включён, но не задан ML_IMAGE" >&2
  exit 1
fi

# Первый запуск: секреты создаются на сервере и никуда не передаются
if [ ! -f .env ]; then
  # Со старой базой новый пароль не подойдёт, а новые ключи разлогинят всех
  if docker volume inspect hohoho_postgres_data >/dev/null 2>&1; then
    echo "Нет .env, но база уже есть: верните прежний .env в $(pwd)" >&2
    exit 1
  fi
  secret() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }
  (
    umask 077
    cat > .env <<EOF
SECRET_KEY=$(secret)
JWT_SECRET_KEY=$(secret)
POSTGRES_PASSWORD=$(secret)
POSTGRES_DB=hohoho
POSTGRES_USER=hohoho
APP_BIND=127.0.0.1
APP_PORT=${INIT_APP_PORT:-8080}
PUBLIC_APP_URL=${INIT_PUBLIC_APP_URL:-}
EOF
  )
  echo "Создан $(pwd)/.env"
fi
chmod 600 .env

new_backend=$BACKEND_IMAGE
new_frontend=$FRONTEND_IMAGE
new_ml=${ML_IMAGE:-}
# Переменные окружения важнее .env, а образы и профили должны браться из файла (нужно для отката)
unset BACKEND_IMAGE FRONTEND_IMAGE ML_IMAGE COMPOSE_PROFILES

read_env() { sed -n "s/^$1=//p" .env | tail -n 1; }

write_env() {
  local tmp
  tmp=$(mktemp .env.XXXXXX)
  grep -v "^$1=" .env > "$tmp" || true
  printf '%s=%s\n' "$1" "$2" >> "$tmp"
  mv "$tmp" .env
}

use_images() {
  write_env BACKEND_IMAGE "$1"
  write_env FRONTEND_IMAGE "$2"
  if [ -n "$3" ]; then write_env ML_IMAGE "$3"; fi
}

# Помощник подарка — профиль ml в COMPOSE_PROFILES из .env; остальные профили (https) остаются как есть
use_profiles() {
  if [ "$1" != "$(read_env COMPOSE_PROFILES)" ]; then write_env COMPOSE_PROFILES "$1"; fi
}

with_ml() {
  local others
  others=$(printf '%s' "$2" | tr ',' '\n' | tr -d ' \r' | grep -vxF -e ml -e '' | paste -sd, - || true)
  if [ "$1" = "true" ]; then others=${others:+$others,}ml; fi
  printf '%s' "$others"
}

# compose up не останавливает сервис выключенного профиля, а контейнер ml занимает ~1,8 ГБ
stop_ml_if_off() {
  case ",$(read_env COMPOSE_PROFILES | tr -d ' \r')," in
    *,ml,*) ;;
    *) docker compose --profile ml rm --stop --force ml >/dev/null 2>&1 || true ;;
  esac
}

start() { docker compose up -d --no-build --remove-orphans --wait --wait-timeout 240; }

old_backend=$(read_env BACKEND_IMAGE)
old_frontend=$(read_env FRONTEND_IMAGE)
old_ml=$(read_env ML_IMAGE)
old_profiles=$(read_env COMPOSE_PROFILES)

# Копия базы перед обновлением; если она не получилась, деплой останавливается
if [ -n "$(docker compose ps -q --status running postgres)" ]; then
  mkdir -p backups
  chmod 700 backups
  backup="backups/pre-deploy-$(date +%Y%m%d-%H%M%S).sql.gz"
  echo "Копия базы: $backup"
  docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$backup"
  ls -1t backups/pre-deploy-*.sql.gz | tail -n +11 | xargs -r rm --
fi

use_images "$new_backend" "$new_frontend" "$new_ml"
use_profiles "$(with_ml "$gift_assistant" "$old_profiles")"

if ! { docker compose pull && start; }; then
  echo "Новая версия не поднялась" >&2
  docker compose ps >&2 || true
  docker compose logs --tail 80 >&2 || true
  if [ -n "$old_backend" ] && [ -n "$old_frontend" ]; then
    # Вместе с образами возвращаются и профили: если помощник только что включили и ему не хватило памяти,
    # приложение остаётся на прежней версии без него
    echo "Откат на предыдущую версию" >&2
    use_images "$old_backend" "$old_frontend" "$old_ml"
    use_profiles "$old_profiles"
    stop_ml_if_off
    start || echo "Откат тоже не удался, нужна ручная проверка" >&2
  fi
  exit 1
fi

stop_ml_if_off

# Удаляем только старые образы этого проекта: на сервере могут жить и другие
for image in "$new_backend" "$new_frontend" ${new_ml:+"$new_ml"}; do
  repo=${image%:*}
  docker images --format '{{.Repository}}:{{.Tag}}' "$repo" |
    grep -vxF -e "$new_backend" -e "$new_frontend" -e "${new_ml:-none}" \
      -e "${old_backend:-none}" -e "${old_frontend:-none}" -e "${old_ml:-none}" |
    xargs -r docker rmi || true
done

docker compose ps
echo "Готово"
