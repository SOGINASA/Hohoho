# Hohoho: бэкенд

Тайный Санта: Flask, SQLAlchemy, PostgreSQL (локально можно SQLite), JWT.
API описано в [frontend/docs/api-contract.md](../frontend/docs/api-contract.md).

## Что внутри

```
backend/
├── app.py              # фабрика приложения, ошибки, CLI, раздача собранного фронтенда
├── config.py           # настройки из окружения
├── models.py           # пользователи, группы, участие, вишлисты, пары, сообщения, уведомления
├── routes/             # auth, groups (+ жеребьёвка), wishlist, gifts (+ раскрытие), chat, extras, admin
├── bot/                # телеграм-бот: экраны и диалоги поверх того же API
├── services/
│   ├── draw.py         # алгоритм жеребьёвки с исключениями
│   ├── exchange.py     # ручная и автоматическая жеребьёвка над базой
│   ├── notifications.py, telegram.py, worker.py
│   ├── accounts.py     # удаление аккаунта и группы
│   └── ml_bridge.py    # превью ссылки и помощник подарка из ../ml
├── utils/              # права доступа, ошибки, разбор входных данных
└── tests/
```

## Запуск локально

Из `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env    # только при первой настройке
python app.py                  # http://localhost:1337, воркер поднимается сам
```

Фронтенд — во втором терминале: `cd frontend; npm install; npm run dev` (http://localhost:5173, `/api`
проксируется на бэкенд). Если фронтенд собран (`npm run build`), Flask отдаёт его сам на порту 1337.

### PostgreSQL

По умолчанию локально используется SQLite (`database/database.db`). Для PostgreSQL задайте в `.env`:

```
DATABASE_URL=postgresql://user:password@localhost:5432/hohoho
```

Подходят и строки подключения Supabase, Neon, Render (`postgres://…`).

## Docker и деплой

Всё приложение (PostgreSQL, API, воркер, фронтенд на nginx) поднимает [docker-compose.yml](../docker-compose.yml)
из корня репозитория:

```powershell
Copy-Item .env.example .env    # в корне; задайте SECRET_KEY, JWT_SECRET_KEY, POSTGRES_PASSWORD
docker compose up -d --build --wait
```

Приложение: http://localhost:8080, проверка базы: `/api/ready`. Автодеплой на VPS: [deploy/README.md](../deploy/README.md).

На хостинге с Dockerfile (Render, Railway, Fly и т. п.): Dockerfile — `backend/Dockerfile`, контекст сборки —
корень репозитория. Нужны переменные `DATABASE_URL`, `SECRET_KEY`, `JWT_SECRET_KEY` (длинные случайные строки:
`python -c "import secrets; print(secrets.token_urlsafe(48))"`), `PUBLIC_APP_URL`. Нужен HTTPS.

Фоновый воркер должен работать **ровно в одном** экземпляре. Если контейнеров несколько, оставьте
`RUN_WORKER=true` только у одного. На бесплатных тарифах, где сервис «засыпает», напоминания не уйдут,
пока он спит.

## Уведомления

О жеребьёвке, новом сообщении, приближении даты вручения, напоминании про вишлист и «спасибо».
В тексте нет ни имён, ни сообщений.

| Канал    | Что настроить                                                                         |
| -------- | ------------------------------------------------------------------------------------- |
| Почта    | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`                    |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, см. раздел «Телеграм-бот»              |

Без этих переменных уведомления только пишутся в лог. Ночью (`NOTIFY_QUIET_HOURS=23-9`) они копятся до утра.

Кроме выбранного канала, каждое событие попадает в центр уведомлений (`GET /api/notifications`, колокольчик на главной)
и приходит пушем на устройства, где человек включил уведомления:

| Где              | Как                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| Браузер          | Web Push. Ключи VAPID создаются сами и хранятся в таблице `app_settings`; свои — `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_CONTACT` |
| Android          | Приложение само раз в ~15 минут спрашивает `/api/notifications` и показывает новое                     |
| iOS              | Так же, фоновой проверкой. Мгновенно — через APNs: `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY` (содержимое .p8), `APNS_BUNDLE_ID`, `APNS_USE_SANDBOX` |

Подписки: `POST/DELETE /api/push/subscriptions`, проверка — `POST /api/push/test`.

## Телеграм-бот

Весь сценарий проходится прямо в чате с ботом (ТЗ, п. 4): регистрация, профиль, группы и приглашения,
вишлист (со ссылкой на товар), исключения и жеребьёвка, получатель, анонимный чат, статусы, прогресс,
спасибо с фото, раскрытие и удаление аккаунта. Редактирования группы и самих желаний в боте нет:
это делается на сайте.

Запуск:

1. Создайте бота в [@BotFather](https://t.me/BotFather) (`/newbot`).
2. Задайте `TELEGRAM_BOT_TOKEN` и `TELEGRAM_BOT_USERNAME`: локально в `backend/.env`, на сервере в `.env`
   рядом с `docker-compose.yml`.
3. Перезапустите приложение (`python app.py` или `docker compose up -d`) и напишите боту `/start`.

Бот работает в фоновом воркере через long polling, вебхук и домен не нужны. Один токен — один запущенный
воркер: если локальный и серверный работают с одним токеном, Telegram отвечает ошибкой 409. Для разработки
заведите отдельного бота. С HTTPS-адресом в `PUBLIC_APP_URL` в меню появляется кнопка Mini App.

Код в `bot/`. Бот вызывает тот же REST API внутри процесса с токеном пользователя, поэтому права и
анонимность проверяются так же, как для сайта. Отвечает только в личных чатах.

## Настройки для демонстрации

```
PROGRESS_REFRESH_SECONDS=0   # прогресс организатору обновляется сразу, а не раз в час
NOTIFY_QUIET_HOURS=          # уведомления уходят и ночью
```

## Безопасность и анонимность

- Пароли хранятся хешами. В JWT вшиты данные самого пользователя (`sub`, `email`, `full_name`, `nickname`,
  `avatar_ornament`, `user_type`, `ver`). Ролей в группах и пар в токене нет: права каждый раз проверяются по базе.
- Смена пароля и удаление аккаунта отзывают выданные токены.
- Свою пару видит только даритель (`/recipient`). Организатор и админ чужих пар не получают ни одним запросом,
  пока пары не раскрыты после даты вручения.
- В чате получателю не отдаются имя и id Санты; время его сообщений округлено до 5 минут, уведомление
  о них тоже уходит на границе 5 минут. Отметок «прочитано» и «онлайн» нет.
- После жеребьёвки организатор не может приблизить дату вручения.
- Ссылки на товары: только `http(s)` с доменным именем; превью проверяет, что адрес публичный.
- Загруженные картинки перекодируются (EXIF с геометками стирается) и отдаются по непредсказуемым адресам.
- Аккаунт удаляется из профиля: личные данные стираются, в проведённых жеребьёвках остаётся
  «Удалённый участник».

Само приложение частоту запросов не ограничивает. В `docker-compose.yml` это делает nginx фронтенда
(`/api/auth/login`, `/api/auth/register`, `/api/invitations/`); при запуске одним образом нужен свой прокси.

## [ML] Помощник подарка (бонус)

`POST /api/groups/<id>/gift-assessment` использует модель из `../ml`. Кнопка на сайте появляется при сборке
фронтенда с `VITE_FEATURE_GIFT_ASSISTANT=true`. Если модели нет, эндпоинт отвечает 503, остальное работает.

- **Docker.** Модель работает в отдельном сервисе `ml` ([../ml/server.py](../ml/server.py), цель `ml`
  в [Dockerfile](Dockerfile)), API обращается к нему по `ML_SERVICE_URL`. Модели e5 и CLIP занимают ~1,8 ГБ
  памяти: в одном процессе, а не в каждом из воркеров gunicorn. Сервис запускается с профилем compose `ml`,
  при автодеплое его включает та же переменная `VITE_FEATURE_GIFT_ASSISTANT`, см. [../deploy/README.md](../deploy/README.md).
- **Без Docker.** Без `ML_SERVICE_URL` модель загружается в процесс API: `pip install -r ../ml/requirements.txt`
  (torch и ~1 ГБ моделей при первом запросе).

## Тесты

```powershell
pytest -q
```

По умолчанию SQLite в памяти. На PostgreSQL — с отдельной пустой базой (тесты удаляют таблицы):

```powershell
$env:TEST_DATABASE_URL = 'postgresql://user:password@localhost:5432/hohoho_test'
pytest -q
Remove-Item Env:TEST_DATABASE_URL
```

## Админ

`flask --app app create-admin`; `GET /api/admin/users`, `PATCH /api/admin/users/<id>`.

## Схема базы

`init-db` (и `python app.py`) создаёт отсутствующие таблицы, но не меняет существующие. Если у вас осталась
база от старого шаблона, удалите `database/database.db` или заведите миграции:
`flask --app app db init`, `db migrate`, `db upgrade`.
