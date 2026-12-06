<p align="center"><img src="docs/readme/hero.png" alt="Друзья обмениваются подарками с секретом"></p>

<h1 align="center">Hohoho</h1>

<p align="center"><b>Тайный Санта для друзей, офиса и семьи</b></p>

<p align="center">
  <a href="https://github.com/SOGINASA/Hohoho/actions/workflows/deploy.yml"><img alt="CI/CD" src="https://github.com/SOGINASA/Hohoho/actions/workflows/deploy.yml/badge.svg"></a>
  <a href="https://github.com/SOGINASA/Hohoho/actions/workflows/apps.yml"><img alt="Apps" src="https://github.com/SOGINASA/Hohoho/actions/workflows/apps.yml/badge.svg"></a>
  <a href="https://github.com/SOGINASA/Hohoho/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/SOGINASA/Hohoho?label=%D0%BF%D1%80%D0%B8%D0%BB%D0%BE%D0%B6%D0%B5%D0%BD%D0%B8%D1%8F"></a>
</p>

<p align="center">
  <a href="https://foodtrack.beast-inside.kz"><b>Открыть сайт</b></a> ·
  <a href="https://github.com/SOGINASA/Hohoho/releases/latest/download/Hohoho.apk">Скачать для Android</a> ·
  <a href="https://github.com/SOGINASA/Hohoho/releases/latest/download/Hohoho-unsigned.ipa">Скачать для iOS</a> ·
  <a href="#демо-аккаунты">Демо-аккаунты</a>
</p>

---

## Содержание

1. [Что это](#что-это)
2. [Как это работает](#как-это-работает)
3. [Возможности](#возможности)
4. [Скриншоты](#скриншоты)
5. [Архитектура](#архитектура)
6. [Стек](#стек)
7. [Модель данных](#модель-данных)
8. [Ключевые процессы](#ключевые-процессы)
9. [Быстрый старт](#быстрый-старт)
10. [Мобильные приложения](#мобильные-приложения)
11. [Деплой](#деплой)
12. [Тесты](#тесты)
13. [Структура репозитория](#структура-репозитория)
14. [Известные ограничения](#известные-ограничения)

---

## Что это

<p align="center"><img src="docs/readme/illustration-idea.png" width="420" alt="Санта за морозным окном"></p>

Hohoho помогает провести Тайного Санту без бумажек в шапке. Организатор создаёт группу и зовёт участников кодом из шести символов. Каждый заполняет вишлист. В назначенный день сервис сам проводит жеребьёвку с учётом исключений: например, «супруги не дарят друг другу».

Дальше каждый видит только своего получателя и его вишлист. С получателем можно анонимно переписываться: Санта остаётся «варежкой» до самого раскрытия. После дня вручения организатор раскрывает пары, а получатели благодарят своих Сант с фото.

Работает в браузере (с установкой как PWA), в приложениях для iOS и Android и в Telegram-боте.

## Как это работает

```mermaid
flowchart TB
  subgraph prep [Подготовка]
    direction LR
    A[Создать группу] --> B[Позвать по коду] --> C[Заполнить вишлисты] --> D[Жеребьёвка]
  end
  subgraph swap [Обмен]
    direction LR
    E[Анонимный чат<br/>с получателем] --> F[Купить и вручить] --> G[Раскрытие пар] --> H[Спасибо Санте]
  end
  prep --> swap
```

<!-- IMG: screens — 4–6 скриншотов пути участника в ряд -->

## Возможности

| Функция | Веб | iOS | Android | Telegram-бот |
|---|:-:|:-:|:-:|:-:|
| Группы, приглашение по коду, копирование кода одной кнопкой | ✅ | ✅ | ✅ | ✅ |
| Вишлист с превью ссылки на товар | ✅ | ✅ | ✅ | ✅ |
| Жеребьёвка с исключениями — вручную или автоматически по дате | ✅ | ✅ | ✅ | ✅ |
| Анонимный чат: с Сантой и с получателем | ✅ | ✅ | ✅ | ✅ |
| Статусы подарка: куплен, получен | ✅ | ✅ | ✅ | ✅ |
| Спасибо Санте с фото | ✅ | ✅ | ✅ | ✅ |
| Раскрытие пар в день вручения | ✅ | ✅ | ✅ | ✅ |
| Центр уведомлений | ✅ | ✅ | ✅ | — |
| Уведомления на устройство | Web Push | APNs / фоновая проверка | раз в ~15 мин | сообщения бота |
| Помощник подарка: «понравится ли?» | по флагу | ✅ | по флагу | — |
| Светлая и тёмная тема | ✅ | ✅ | ✅ | — |
| Снег по переключателю в профиле | ✅ | — | ✅ | — |

Редактирование группы и самих желаний в боте недоступно: это делается на сайте.

## Скриншоты

<details>
<summary>Веб</summary>

<!-- IMG: docs/readme/screens/web-* -->

</details>

<details>
<summary>iOS</summary>

<!-- IMG: docs/readme/screens/ios-* -->

</details>

<details>
<summary>Android и Telegram-бот</summary>

<!-- IMG: docs/readme/screens/android-*, bot-* -->

</details>

### Демо-аккаунты

На странице входа есть кнопки демо-аккаунтов. Пароль у всех: `demo1234`.

| Аккаунт | Кто это |
|---|---|
| `aigerim@demo.kz` | организатор групп «Офис, 3 этаж» и «Семья» |
| `boris@demo.kz` | участник, вишлист заполнен |
| `vika@demo.kz` | участник |
| `gosha@demo.kz` | участник |

Заполнить сервер демо-данными: `python3 deploy/seed_demo.py [адрес API]`.

## Архитектура

<!-- IMG: docs/readme/devices-mockup.png — вставить, когда на экраны лягут скриншоты -->

```mermaid
flowchart TB
  subgraph clients [Клиенты]
    direction LR
    WEB[Веб / PWA<br/>React]
    AND[Android<br/>WebView]
    IOS[iOS<br/>SwiftUI]
    TG[Telegram-бот]
  end

  PROXY[nginx или Caddy · HTTPS]
  FRONT[frontend<br/>nginx + React]
  API[backend<br/>Flask API]
  W[worker<br/>уведомления, автожеребьёвка, бот]
  ML[ml<br/>помощник подарка]
  DB[(PostgreSQL 16)]
  SHOPS[Страницы товаров]
  OUT[Web Push · APNs · почта]

  WEB --> PROXY
  AND --> PROXY
  IOS --> PROXY
  TG <--> W
  PROXY --> FRONT
  FRONT -->|/api| API
  API -.->|превью ссылки| SHOPS
  API --> ML
  API --> DB
  W --> DB
  W --> OUT
```

- **frontend.** React-приложение, раздаётся nginx'ом и проксирует `/api` на бэкенд. Его же открывают Android-приложение (WebView) и Telegram Mini App.
- **backend.** Flask API: авторизация по JWT, права проверяются на каждый ресурс. Анонимность обеспечивается на сервере: таблица пар целиком наружу не уходит до раскрытия.
- **worker.** Тот же образ, что у backend, в отдельном контейнере. Проводит жеребьёвку по дате, рассылает уведомления и напоминания, держит Telegram-бота (long polling). Должен работать ровно в одном экземпляре.
- **ml.** Отдельный сервис с моделями (~1,8 ГБ памяти). Запускается только при включённом помощнике подарка; без него оценка отвечает «Помощник не отвечает», остальное работает.
- **iOS.** Нативное приложение на SwiftUI. Говорит с тем же API; без сервера работает на встроенном демо-сервере.

Подробнее о слоях фронтенда: [frontend/docs/architecture.md](frontend/docs/architecture.md). API: [frontend/docs/api-contract.md](frontend/docs/api-contract.md).

## Стек

| Часть | Технологии |
|---|---|
| Фронтенд | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, Zustand, React Router, MSW, Vitest, Playwright. Архитектура Feature-Sliced Design |
| Бэкенд | Python, Flask, SQLAlchemy, PostgreSQL 16 (локально SQLite), JWT, pywebpush, httpx |
| ML | sentence-transformers: `multilingual-e5-small` для текста, `clip-ViT-B-32` для фото; scikit-learn HistGradientBoosting с изотонической калибровкой |
| iOS | Swift, SwiftUI, iOS 18+, проект из `project.yml` (XcodeGen) |
| Android | Kotlin, WebView, JobScheduler, без сторонних библиотек |
| Инфраструктура | Docker Compose, nginx / Caddy, GitHub Actions, GitHub Container Registry, GitHub Releases |

## Модель данных

```mermaid
erDiagram
  User ||--o{ Group : "организует"
  User ||--o{ Membership : "участвует"
  Group ||--o{ Membership : "участники"
  Membership ||--o{ WishlistItem : "вишлист"
  Group ||--o{ Exclusion : "исключения"
  Group ||--o{ Pair : "пары"
  Pair ||--o{ Message : "чат"
```

На схеме только ядро обмена. Остальные таблицы привязаны к **User**: `Notification`, `NotificationRead`, `PushSubscription`, `Media`, `TelegramLinkToken`, `BotSession`.

- **Pair** — результат жеребьёвки и самая секретная таблица. Ссылается на дарителя и получателя (оба — `User`). Пара `(группа, даритель)` и пара `(группа, получатель)` уникальны, дарить себе запрещено ограничением в базе. Здесь же статус подарка (`pending → purchased → received`) и спасибо.
- **Notification** хранит событие для центра уведомлений; поле `send_after` задаёт, когда его можно показать и отправить.
- **AppSetting** — служебные значения, например автоматически созданные ключи VAPID.

## Ключевые процессы

<table align="center">
  <tr>
    <td align="center"><a href="#жеребьёвка"><img src="docs/readme/illustration-draw.png" width="130" alt="Жеребьёвка"></a><br/>Жеребьёвка</td>
    <td align="center"><a href="#анонимный-чат"><img src="docs/readme/illustration-chat.png" width="130" alt="Анонимный чат"></a><br/>Анонимный чат</td>
    <td align="center"><a href="#уведомления"><img src="docs/readme/illustration-notifications.png" width="130" alt="Уведомления"></a><br/>Уведомления</td>
    <td align="center"><a href="#превью-ссылки-на-товар"><img src="docs/readme/illustration-wishlist.png" width="130" alt="Вишлист"></a><br/>Превью ссылки</td>
    <td align="center"><a href="#помощник-подарка"><img src="docs/readme/illustration-assistant.png" width="130" alt="Помощник подарка"></a><br/>Помощник подарка</td>
  </tr>
</table>

### Жизненный цикл группы

```mermaid
stateDiagram-v2
  [*] --> Сбор: группа создана
  Сбор --> Пары: жеребьёвка (вручную или в draw_at)
  Пары --> Вручение: наступил exchange_at
  Вручение --> Раскрыто: организатор раскрыл пары
  Раскрыто --> [*]
```

В группе две даты: `draw_at` — когда пройдёт жеребьёвка, `exchange_at` — день вручения. Раскрыть пары можно не раньше дня вручения, отменить раскрытие нельзя. Участники голосуют за раскрытие, решение принимает организатор.

### Жеребьёвка

```mermaid
sequenceDiagram
  actor O as Организатор
  participant API as backend
  participant D as draw.py
  participant DB as PostgreSQL
  participant W as worker

  alt вручную
    O->>API: POST /groups/:id/draw
  else по расписанию
    W->>API: наступил draw_at
  end
  API->>D: участники + исключения
  D-->>API: распределение без нарушений<br/>или ошибка «невозможно»
  API->>DB: Pair × N
  API->>DB: Notification «Жеребьёвка прошла» каждому
```

Если исключения делают распределение невозможным, организатор получает уведомление об этом, а группа остаётся в сборе.

### Анонимный чат

```mermaid
sequenceDiagram
  actor S as Санта
  participant API as backend
  participant W as worker
  actor R as Получатель

  S->>API: сообщение
  API->>API: Notification, send_after = следующая граница 5 минут
  Note over API: точное время уведомления<br/>выдало бы, кто сейчас в сети
  W->>R: «Новое сообщение от Санты»
  R->>API: ответ
  API->>W: уведомление Санте без задержки
```

Для получателя Санта — варежка с номером. Пока одно уведомление о сообщении не ушло, следующие не копятся.

### Уведомления

```mermaid
flowchart LR
  E[Событие:<br/>жеребьёвка, сообщение,<br/>напоминание, спасибо] --> N[(Notification)]
  N --> C[Центр уведомлений<br/>в приложении]
  N --> W[worker]
  W --> M[Почта]
  W --> T[Telegram]
  W --> WP[Web Push<br/>браузер]
  W --> AP[APNs<br/>iPhone]
```

- Центр уведомлений отдаёт `GET /api/notifications`. Android опрашивает его раз в ~15 минут, iPhone без APNs — фоновой проверкой.
- Разрешение на уведомления спрашивается только по нажатию кнопки, без всплывающего запроса при входе.
- Ночью (`NOTIFY_QUIET_HOURS`, по умолчанию 23–9) уведомления копятся до утра. В центре событие видно сразу.
- В тексте уведомлений нет ни имён, ни содержания сообщений.
- Ключи VAPID создаются автоматически при первом запросе. APNs включается переменными `APNS_*`.

### Превью ссылки на товар

```mermaid
flowchart TD
  U[Ссылка из вишлиста] --> H{Магазин}
  H -->|Ozon| O[Название из адреса товара,<br/>страницу не загружаем]
  H -->|Wildberries| WB[Просим вписать название,<br/>ссылка сохранится]
  H -->|Kaspi и остальные| F[Загрузка страницы<br/>только внешние адреса,<br/>LINK_PREVIEW_PROXY]
  F -->|получилось| R[JSON-LD, OpenGraph:<br/>название, цена, картинка]
  F -->|отказ| M[Понятное сообщение<br/>для этого магазина]
```

Страница загружается с браузерным User-Agent. Защита от SSRF пропускает только внешние адреса.

### Помощник подарка

```mermaid
flowchart LR
  G[Подарок:<br/>текст, ссылка или фото] --> F[16 признаков<br/>на эмбеддингах<br/>e5 / CLIP]
  WL[Вишлист, интересы,<br/>«что не дарить», бюджет] --> F
  F --> M[HistGradientBoosting<br/>+ изотоническая<br/>калибровка]
  M --> R[Вероятность, вердикт,<br/>совпадения, причины]
```

Признаки интерпретируемые: сходство подарка с вишлистом, интересами и списком «что не дарить», совпадение категорий, цена относительно бюджета. В ответе помощник также показывает конфликты. Модель обучена на синтетическом датасете: 23 категории, 163 товара с ценами в тенге. Монотонность гарантирует, что сходство с «что не дарить» никогда не повышает оценку. Подробности: [ml/README.md](ml/README.md).

## Быстрый старт

### Docker — всё приложение

```bash
cp .env.example .env
# впиши SECRET_KEY, JWT_SECRET_KEY, POSTGRES_PASSWORD: openssl rand -hex 32
docker compose up -d --build --wait
```

Приложение: http://localhost:8080. Проверка: http://localhost:8080/api/ready.

Профили (`COMPOSE_PROFILES` в `.env`):

| Профиль | Что добавляет |
|---|---|
| `ml` | Помощник подарка. Нужно ~2,5 ГБ свободной памяти и ~3 ГБ диска. Вместе с ним включи `VITE_FEATURE_GIFT_ASSISTANT=true` |
| `https` | Caddy с автоматическим сертификатом. Нужны свободные порты 80/443 и `DOMAIN` |

### Без Docker — для разработки

```bash
# бэкенд: http://localhost:1337, воркер поднимается сам, база — SQLite
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python app.py
```

```bash
# фронтенд: http://localhost:5173, /api проксируется на бэкенд
cd frontend
npm install
npm run dev
```

Фронтенд работает и без бэкенда, на моках: `VITE_USE_MOCKS=true` в `frontend/.env`.

### Переменные окружения

Полный список с комментариями: [.env.example](.env.example), [backend/README.md](backend/README.md).

| Переменная | Зачем |
|---|---|
| `SECRET_KEY`, `JWT_SECRET_KEY`, `POSTGRES_PASSWORD` | Обязательные секреты |
| `PUBLIC_APP_URL` | Адрес сайта для ссылок в уведомлениях |
| `SMTP_*` | Почта. Без неё письма только пишутся в лог |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | Telegram-бот |
| `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_CONTACT` | Свои ключи Web Push. Без них создаются автоматически |
| `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY`, `APNS_BUNDLE_ID`, `APNS_USE_SANDBOX` | Мгновенные пуши на iPhone |
| `LINK_PREVIEW_PROXY` | Прокси для чтения страниц товаров (например, из Казахстана для Kaspi) |
| `NOTIFY_QUIET_HOURS`, `REMINDER_DAYS_BEFORE`, `PROGRESS_REFRESH_SECONDS` | Тихие часы, напоминания, частота обновления прогресса |
| `VITE_FEATURE_GIFT_ASSISTANT`, `VITE_DEMO_ACCOUNTS` | Кнопка помощника и блок демо-аккаунтов на сайте (при сборке) |

## Мобильные приложения

Свежие сборки GitHub Actions выкладывает в [Releases](https://github.com/SOGINASA/Hohoho/releases/latest) после каждого изменения в `android/` или `ios/`.

| Платформа | Файл | Как поставить |
|---|---|---|
| Android | [Hohoho.apk](https://github.com/SOGINASA/Hohoho/releases/latest/download/Hohoho.apk) | Скачать на телефон и открыть. Android попросит разрешить установку из этого источника |
| iOS | [Hohoho-unsigned.ipa](https://github.com/SOGINASA/Hohoho/releases/latest/download/Hohoho-unsigned.ipa) | Сборка без подписи Apple. Ставится через AltStore или Sideloadly со своим Apple ID. С бесплатным аккаунтом работает 7 дней, потом переустановить |

Собрать самому:

- **Android:** открыть `android/` в Android Studio или `./gradlew assembleRelease`. Постоянный ключ подписи в CI задаётся секретами `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`; без них APK подписан отладочным ключом. Подробнее: [android/README.md](android/README.md).
- **iOS:** открыть `ios/Hohoho.xcodeproj`, схема **Hohoho**, ⌘R. После добавления файлов — `xcodegen generate`. Подробнее: [ios/README.md](ios/README.md).

## Деплой

```mermaid
flowchart LR
  P[push в main] --> T[Тесты]
  T --> B[Образы backend,<br/>frontend, ml]
  B --> G[(GHCR)]
  G --> S[Сервер по SSH:<br/>копия базы, pull,<br/>перезапуск]
  S -.->|не поднялось| RB[Откат]
  P --> A[Сборка APK и IPA]
  A --> R[(GitHub Releases)]
```

Верхняя ветка — `deploy.yml`, образы уходят в GitHub Container Registry. Нижняя — `apps.yml`, запускается при изменениях в `android/` или `ios/`. Если сервер не поднялся, он откатывается на прошлую версию. На сервере ничего не собирается и git не нужен. Перед каждым деплоем снимается копия базы, хранятся последние 10. Настройка сервера, HTTPS, секретов и обслуживание: [deploy/README.md](deploy/README.md).

## Тесты

```bash
cd backend && pytest          # API, жеребьёвка, уведомления, пуши, превью ссылок
cd frontend && npm test       # Vitest + Testing Library на MSW-моках
cd frontend && npm run typecheck && npm run lint
cd frontend && npm run test:e2e   # Playwright
cd ml && pytest               # парсер ссылок, оценка, сервис
```

В CI перед сборкой образов запускаются тесты бэкенда и фронтенда: если они падают, деплоя нет.

## Структура репозитория

```text
Hohoho/
├── frontend/          React-приложение (FSD: app, pages, features, entities, shared)
│   └── docs/          контракт API и архитектура фронтенда
├── backend/           Flask API, воркер, Telegram-бот, тесты
│   ├── routes/        auth, groups, wishlist, gifts, chat, notifications, extras, admin
│   ├── services/      жеребьёвка, уведомления, пуши, превью ссылок, мост к ML
│   └── bot/           экраны и диалоги бота
├── ml/                помощник подарка: модели, обучение, HTTP-сервис
├── ios/               нативное приложение на SwiftUI
├── android/           приложение-обёртка на Kotlin
├── deploy/            скрипт деплоя, конфиг nginx, демо-данные
├── docs/              ТЗ и дизайн интерфейса
├── docker-compose.yml postgres, backend, worker, frontend, ml, caddy
└── .github/workflows/ CI/CD и сборка приложений
```

## Известные ограничения

- **Kaspi** не отдаёт страницы серверам за пределами Казахстана. Чтобы превью работало, нужен сервер в KZ или `LINK_PREVIEW_PROXY` с казахстанским адресом.
- **Wildberries** закрывает страницы товаров от автоматических запросов. Название вписывается вручную, ссылка сохраняется.
- **Ozon** тоже закрыт, поэтому название восстанавливается из адреса товара. Цены и картинки нет.
- **iOS-сборка без подписи.** Для TestFlight и App Store нужен платный аккаунт разработчика.
- **Android без Firebase:** уведомления приходят с задержкой до ~15 минут, а не мгновенно.
- **Помощник подарка** требует ~2,5 ГБ памяти на сервере, поэтому по умолчанию выключен.

<p align="center"><img src="docs/readme/empty-states.png" width="200" alt="Снеговик с пустой коробкой"></p>
