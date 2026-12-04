# Flask Backend Template

Базовый шаблон Flask-бэкенда (вынесен из проекта FoodTrack). Из коробки: JWT-авторизация, модель пользователя, админ-эндпоинты, тесты, Docker.

## Что внутри

```
flask-template/
├── app.py                  # Фабрика приложения, error handlers, CLI-команды
├── config.py               # Config / Development / Testing / Production
├── models.py               # db + модель User
├── routes/
│   ├── auth.py             # register, login, refresh, me, profile,
│   │                       # change/forgot/reset password, verify-email,
│   │                       # deactivate, delete
│   └── admin.py            # список пользователей, смена роли/статуса
├── services/               # бизнес-логика (пусто, добавляй свои сервисы)
├── utils/
│   ├── decorators.py       # @admin_required
│   └── request_helpers.py  # IP клиента, парсинг User-Agent
├── tests/
│   ├── conftest.py         # фикстуры: app, client, create_user, auth_headers...
│   └── test_auth.py        # тесты auth + admin
├── database/               # локальная SQLite (не попадает в Git и Docker)
├── Dockerfile / docker-compose.yml / entrypoint.sh
├── requirements.txt
└── .env.example
```

## Быстрый старт

Команды выполняются из `backend/`. Локальный Python использует SQLite,
Docker Compose — PostgreSQL 16. Один `.env` подходит для обоих режимов.

### Локально с SQLite (без Docker)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env   # только при первой настройке
python app.py
```

При запуске автоматически создаются папка `backend/database`, файл `database.db`
и отсутствующие таблицы. Данные сохраняются между запусками. Можно также запускать
`python backend/app.py` из корня проекта: путь к базе останется тем же.
Если `.env` уже существует, сохраните его и задайте `DATABASE_ENGINE=sqlite`,
а `DATABASE_URL` удалите или оставьте пустым.

Для запуска через Flask CLI сначала выполните `flask --app app init-db`,
затем `flask --app app run --debug`.

### Docker (приложение и база)

```powershell
Copy-Item .env.example .env   # только если .env ещё нет
# Задайте SECRET_KEY, JWT_SECRET_KEY и POSTGRES_PASSWORD в .env.
docker compose up -d --build --wait
docker compose ps
```

API: http://localhost:5000/api, проверка соединения с БД: http://localhost:5000/api/ready.
Приложение ждёт готовности PostgreSQL, создаёт отсутствующие таблицы и запускает
Gunicorn. Данные хранятся в постоянном томе `postgres_data`; `docker compose down`
сохраняет их, а `docker compose down -v` удаляет. PostgreSQL доступен с компьютера
только через `127.0.0.1:5432`, внутри Docker — через `postgres:5432`.
`POSTGRES_PORT` меняет внешний порт базы, `PORT` — внешний порт API.

Compose задаёт `DATABASE_ENGINE=postgresql`, использует `POSTGRES_*` из `.env`,
а `DATABASE_URL` намеренно переопределяет
пустым значением, чтобы локальный адрес не попал в контейнер. Пароль передаётся
отдельно от URL и может содержать специальные символы. Изменение пароля в `.env`
не меняет пароль пользователя уже созданной базы.

```powershell
docker compose exec backend flask create-admin
docker compose logs -f backend postgres
docker compose down
```

### Выбор базы и необязательный локальный PostgreSQL

При локальном запуске явный `DATABASE_URL` имеет приоритет над `DATABASE_ENGINE`.
Без URL режим `sqlite` (по умолчанию) выбирает `backend/database/database.db`,
а `postgresql` собирает подключение из `POSTGRES_*`. Относительные пути в SQLite URL
считаются от `backend/`. Поддерживаются также `sqlite:///:memory:`,
`postgresql://...` и `postgresql+psycopg://...`.

При необходимости Python можно подключить к PostgreSQL из Docker:

```powershell
docker compose up -d postgres --wait
$env:DATABASE_ENGINE = 'postgresql'
python app.py
# После остановки приложения верните локальный режим:
Remove-Item Env:DATABASE_ENGINE
```

Тесты по умолчанию используют изолированный SQLite в памяти:

```bash
pytest tests/ -v
```

Для проверки на PostgreSQL создайте отдельную тестовую базу:

```powershell
docker compose exec postgres sh -c 'createdb -U "$POSTGRES_USER" decentra_test'
$env:TEST_DATABASE_URL = 'postgresql+psycopg://decentra:decentra-local-password@localhost:5432/decentra_test'
pytest tests/ -v
Remove-Item Env:TEST_DATABASE_URL
```

Подставьте свои реквизиты; пароль в URL должен быть URL-экранирован.
Тесты удаляют таблицы в указанной базе, поэтому рабочую базу здесь использовать нельзя.

Создать администратора:

```bash
flask create-admin
```

## API

| Метод | URL | Описание |
|---|---|---|
| POST | `/api/auth/register` | Регистрация (email / nickname / identifier + password) |
| POST | `/api/auth/login` | Вход, возвращает access + refresh токены |
| POST | `/api/auth/refresh` | Обновление access-токена (refresh-токен в заголовке) |
| GET | `/api/auth/me` | Текущий пользователь |
| PUT | `/api/auth/profile` | Обновление full_name / nickname |
| POST | `/api/auth/change-password` | Смена пароля |
| POST | `/api/auth/forgot-password` | Запрос сброса пароля (отправка email — TODO) |
| POST | `/api/auth/reset-password` | Сброс пароля по токену |
| POST | `/api/auth/verify-email` | Подтверждение email по токену |
| POST | `/api/auth/deactivate` | Деактивация аккаунта (с паролем) |
| DELETE | `/api/auth/deactivate` | Полное удаление аккаунта |
| GET | `/api/admin/users` | Список пользователей (пагинация, поиск) — только admin |
| PATCH | `/api/admin/users/<id>` | Смена is_active / is_verified / user_type — только admin |

## Как расширять

**Новая модель** — добавь класс в `models.py` (или разбей на пакет `models/`), связи на User вешай через `db.relationship(..., cascade='all, delete-orphan')`.

**Новый блюпринт** — файл в `routes/`, экспорт в `routes/__init__.py`, регистрация в `app.py`:

```python
app.register_blueprint(items_bp, url_prefix='/api/items')
```

**Бизнес-логика** — в `services/` (не забывай, что `services/__init__.py` должен существовать).

**Миграции** — Flask-Migrate уже подключён:

`init-db` создаёт отсутствующие таблицы, но не изменяет существующие. Для последующих
изменений схемы создавайте и применяйте миграции:

```bash
flask db init && flask db migrate -m "..." && flask db upgrade
```

Локальная SQLite и PostgreSQL в Docker — независимые базы. Переключение режима
не переносит и не синхронизирует данные между ними. Для переноса существующих
данных нужен отдельный импорт.

## Что осталось в FoodTrack (бери оттуда при необходимости)

- **OAuth** (Google/GitHub/Apple/Telegram) — `routes/oauth.py` + `services/oauth_service.py` + поля oauth_* в User
- **WebAuthn / биометрия** — `routes/webauthn.py`
- **WebSocket** (flask-sock) — `services/websocket_service.py` + `@sock.route` в `app.py`
- **Web Push** (pywebpush, VAPID) — `services/push_service.py` + CLI `generate-vapid`
- **Планировщик** (APScheduler) — `services/scheduler_service.py`
- **Аудит-лог входов** — `services/auth_logger.py` + модель `AuditLog`
