# Автодеплой на VPS

Каждый push в `main`: тесты → сборка образов → публикация в GitHub Container Registry → по SSH на сервере
копия базы, `docker compose pull` и перезапуск. Если новая версия не поднялась, возвращается предыдущая.
На сервере ничего не собирается и git не нужен.

```
интернет ──► nginx сервера или Caddy (HTTPS) ──► frontend (nginx) ──/api──► backend ──► postgres
                                                                             worker ───┘
```

## 1. Сервер

Нужен Docker с плагином Compose v2: [инструкция для Debian](https://docs.docker.com/engine/install/debian/).
Больше вручную готовить ничего не надо: деплой идёт под `root` в `/root/hohoho`, а файл `.env` со случайными
секретами создаётся при первом запуске. Порт и адрес приложения для него берутся из переменных `APP_PORT`
и `PUBLIC_APP_URL` (по умолчанию `3000` и `https://foodtrack.beast-inside.kz`).

Остальные настройки (почта, Telegram) допишите в `/root/hohoho/.env` по образцу [.env.example](../.env.example)
и выполните `docker compose up -d --no-build`. Пароль базы одной правкой `.env` поменять нельзя.

SSH-ключ из секрета `VPS_SSH_KEY` даёт root на сервере: его может получить любой, кто может менять workflow
в репозитории. Защитите ветку `main`. Чтобы ключ можно было отозвать, не теряя свой доступ, заведите для
деплоя отдельный (`ssh-keygen -t ed25519`) и добавьте его `.pub` в `authorized_keys`.

## 2. HTTPS

Сначала направьте A-запись домена на IP сервера.

**nginx сервера уже проксирует корень нужного домена на локальный порт, и этот порт свободен**: конфиг nginx
не меняется, пропишите этот порт в `APP_PORT`. Для `foodtrack.beast-inside.kz` это:

```
APP_PORT=3000
PUBLIC_APP_URL=https://foodtrack.beast-inside.kz
```

Порт 3000 объявлен и в compose-файле фронтенда FoodTrack: одновременно с Hohoho он запуститься не сможет.

**На сервере уже есть nginx, но домен новый** (порты 80/443 заняты): добавьте отдельный сайт, чужие конфиги не трогайте.
Проверьте, что порт 8080 свободен (`ss -ltn`), иначе поменяйте `APP_PORT` и здесь, и в `.env`.

```bash
sudo cp nginx-host.conf /etc/nginx/sites-available/hohoho     # файл deploy/nginx-host.conf, впишите свой домен
sudo ln -s /etc/nginx/sites-available/hohoho /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d hohoho.example.com
```

**Чистый сервер**: допишите в `/root/hohoho/.env`, сертификат получит Caddy:

```
COMPOSE_PROFILES=https
DOMAIN=hohoho.example.com
```

## 3. GitHub

Репозиторий → Settings → Secrets and variables → Actions (нужны права администратора).

| Secret            | Значение                                                           |
| ----------------- | ------------------------------------------------------------------ |
| `VPS_HOST`        | IP или домен сервера                                               |
| `VPS_SSH_KEY`     | весь файл приватного ключа без пароля                              |
| `VPS_KNOWN_HOSTS` | вывод `ssh-keyscan -t ed25519 <VPS_HOST>`                          |

Сверьте ключ из `ssh-keyscan` с тем, что показывает сам сервер:
`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Если SSH не на порту 22, добавьте `-p <порт>`
к `ssh-keyscan` и переменную `VPS_PORT`.

| Variable                      | Значение                                       |
| ----------------------------- | ---------------------------------------------- |
| `DEPLOY_ENABLED`              | `true` — без этого шаг деплоя пропускается     |
| `VPS_USER`                    | необязательно, по умолчанию `root`             |
| `VPS_PORT`                    | необязательно, по умолчанию `22`               |
| `APP_PORT`, `PUBLIC_APP_URL`  | необязательно, см. раздел «Сервер»             |
| `DEPLOY_PATH`                 | необязательно, по умолчанию `hohoho`           |
| `VITE_FEATURE_GIFT_ASSISTANT` | необязательно; зависимости ML в образ не входят |
| `VITE_DEMO_ACCOUNTS`          | необязательно                                  |

## 4. Запуск

Push в `main` или Actions → CI/CD → Run workflow. Проверка: `https://<домен>/api/ready`.

## Обслуживание (на сервере, в `/root/hohoho`)

```bash
docker compose ps
docker compose logs -f backend worker
docker compose exec backend flask --app app create-admin
ls -lt backups/            # копии базы перед деплоями, хранятся последние 10
```

Восстановление из копии стирает текущие данные базы:

```bash
docker compose stop backend worker
docker compose exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
gunzip -c backups/ИМЯ.sql.gz | docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB"'
docker compose up -d --no-build
```

Не выполняйте `docker compose down -v`: ключ `-v` удаляет том с базой.

Копии лежат на том же сервере — важные забирайте на другую машину.

## Изменения схемы базы

`init-db` создаёт только отсутствующие таблицы. Если в `models.py` меняются существующие, автодеплой их
не обновит: нужны миграции Flask-Migrate или ручной `ALTER TABLE`.
