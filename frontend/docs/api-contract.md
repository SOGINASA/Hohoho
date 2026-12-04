# API для фронтенда

Что фронтенд ждёт от бэкенда. Мок-сервер в `src/mocks/handlers/` отвечает ровно так же,
поэтому при сомнениях смотри туда: это работающий пример каждого ответа.

Базовый путь — `/api`. В dev Vite проксирует его на `http://localhost:5000`.

## Общие правила

- Поля в JSON пишутся в `snake_case`. Id передаются строками.
- Даты передаются в ISO 8601 со смещением, например `2026-12-14T19:00:00+05:00`.
- Деньги передаются **в минимальных единицах**: `budget_minor: 1000000` означает 10 000 ₸. Валюта: `KZT` | `RUB` | `USD`.
- Авторизация идёт через заголовок `Authorization: Bearer <access_token>`.
- Ошибка выглядит так: `{ "error": "Текст для человека", "code": "<код>", "details": {...} }`.
  - `code` и `details` необязательны.
  - Поле `error` фронтенд показывает пользователю как есть, поэтому пишите его по-русски и по-человечески.

| HTTP | `code`            | Когда                                                                 |
| ---- | ----------------- | --------------------------------------------------------------------- |
| 400  | `validation`      | Неверные поля; `details` может содержать `{ поле: "текст" }`          |
| 401  | —                 | Нет токена или он истёк; фронтенд один раз вызывает `/auth/refresh`   |
| 403  | `forbidden`       | Пользователь не участник группы или не организатор                    |
| 404  | `not_found`       | Нет группы, кода или переписки                                        |
| 404  | `not_drawn`       | `GET /recipient` до жеребьёвки                                        |
| 409  | `conflict`        | Жеребьёвка уже прошла, вступить нельзя и т. п.                        |
| 422  | `draw_impossible` | Исключения не дают провести жеребьёвку; `error` объясняет, кто мешает |

## Анонимность: что проверяет бэкенд

1. Никакой ответ не раскрывает получателю имя Санты: ни переписка, ни сообщения, ни статусы.
2. `POST /draw` не возвращает пары. Каждый видит только своего получателя через `/recipient`.
3. В `/progress` только числа, и видит его только организатор.
4. Id переписки непрозрачный: по нему нельзя вычислить участников.
5. `sent_at` сообщений Санты получателю приходит округлённым до 5 минут. Отметки «прочитано» и «онлайн» о Санте не отдаются.

Фронтенд скрывает данные только для удобства интерфейса. Защищает их бэкенд.

## Аккаунт

Уже есть в `backend/`:

| Метод  | Путь               | Тело / ответ                                                           |
| ------ | ------------------ | ---------------------------------------------------------------------- |
| POST   | `/auth/register`   | `{email, password, full_name}` → `{user, access_token, refresh_token}` |
| POST   | `/auth/login`      | `{email, password}` → то же                                            |
| POST   | `/auth/refresh`    | refresh-токен в `Authorization` → `{access_token}`                     |
| GET    | `/auth/me`         | → `{data: {user}}`                                                     |
| PUT    | `/auth/profile`    | `{full_name?, avatar_ornament?}` → `{user}`                            |
| DELETE | `/auth/deactivate` | → 204                                                                  |

Нужно добавить:

| Метод | Путь                  | Тело / ответ                                            |
| ----- | --------------------- | ------------------------------------------------------- |
| PUT   | `/auth/notifications` | `{channel: "email" \| "telegram" \| "none"}` → `{user}` |
| POST  | `/auth/avatar`        | multipart, поле `file`; картинка 256×256 → `{user}`     |

`user` выглядит так: `{id, email, nickname, full_name, avatar_ornament: 1..12 | null, avatar_url | null, notification_channel}`.

## Группы

Объект `group`:
`{id, name, budget_minor, currency, draw_at, exchange_at, timezone, phase, my_role, member_count, invite_code, organizer_name, my_wishlist_filled}`.

- `phase` — одно из `gathering` | `drawn` | `exchanged` | `archived`.
- `my_role` — `organizer` или `member`.

| Метод  | Путь                             | Кто                | Тело / ответ                                                                                                                                   |
| ------ | -------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/groups`                        | все                | → `{groups: [group]}`                                                                                                                          |
| POST   | `/groups`                        | все                | `{name, budget_minor, currency, draw_at, exchange_at}` → 201 `{group}`                                                                         |
| GET    | `/groups/:id`                    | участник           | → `{group}`                                                                                                                                    |
| PATCH  | `/groups/:id`                    | организатор        | те же поля, частично → `{group}`                                                                                                               |
| DELETE | `/groups/:id`                    | организатор        | → 204                                                                                                                                          |
| GET    | `/invitations/:code`             | **без входа тоже** | → `{invitation: {group_id, group_name, organizer_name, budget_minor, currency, draw_at, exchange_at, member_count, joinable, already_member}}` |
| POST   | `/groups/join`                   | все                | `{code}` → `{group}`; после жеребьёвки 409                                                                                                     |
| GET    | `/groups/:id/members`            | участник           | → `{members: [{user_id, display_name, avatar_ornament, avatar_url, role, wishlist_filled, is_me}]}`                                            |
| POST   | `/groups/:id/members/:uid/nudge` | организатор        | напомнить заполнить вишлист → 204                                                                                                              |
| GET    | `/groups/:id/progress`           | организатор        | → `{progress: {total, purchased, received, updated_at}}`; данные обновляются раз в час                                                         |
| GET    | `/groups/:id/exclusions`         | организатор        | → `{exclusions: [{id, user_ids}]}`                                                                                                             |
| PUT    | `/groups/:id/exclusions`         | организатор        | `{exclusions: [{user_ids}]}`; список заменяется целиком                                                                                        |

Код приглашения состоит из 6 символов `A–Z0-9` без похожих (`0/O`, `1/I`). На вход код может прийти с дефисом и в любом регистре.

## Жеребьёвка и получатель

| Метод | Путь                    | Ответ                                                                                                 |
| ----- | ----------------------- | ----------------------------------------------------------------------------------------------------- |
| POST  | `/groups/:id/draw`      | только организатор → `{group}` (без пар); 409, если жеребьёвка уже была; 422 `draw_impossible`        |
| GET   | `/groups/:id/recipient` | → `{recipient: {display_name, avatar_ornament, avatar_url, wishlist}}`; до жеребьёвки 404 `not_drawn` |

Жеребьёвку нужно запускать и автоматически, когда наступает `draw_at`. Алгоритм с перебором и
понятными причинами отказа лежит в `src/mocks/draw.ts` вместе с тестами.

## Вишлист (свой, в каждой группе отдельный)

`wishlist` выглядит так: `{items: [{id, title, comment, url | null}], do_not_gift, sizes: {clothing, shoes, ring}}`.

| Метод  | Путь                                 | Тело / ответ                             |
| ------ | ------------------------------------ | ---------------------------------------- |
| GET    | `/groups/:id/wishlist`               | → `{wishlist}`                           |
| POST   | `/groups/:id/wishlist/items`         | `{title, comment?, url?}` → 201 `{item}` |
| PATCH  | `/groups/:id/wishlist/items/:itemId` | частично → `{item}`                      |
| DELETE | `/groups/:id/wishlist/items/:itemId` | → 204                                    |
| PUT    | `/groups/:id/wishlist/preferences`   | `{do_not_gift?, sizes?}` → `{wishlist}`  |

Ссылки должны быть только `http(s)`. Локальные адреса и IP отклоняются: это защита от SSRF, если бэкенд будет ходить по ссылке.

## Статусы подарка

`gifts` выглядит так: `{outgoing, incoming}`, где каждое значение — `pending` | `purchased` | `received`.

- `outgoing` — подарок, который дарю я.
- `incoming` — подарок, который дарят мне.

| Метод | Путь                                   | Кто ставит             |
| ----- | -------------------------------------- | ---------------------- |
| GET   | `/groups/:id/gifts`                    | → `{gifts}`            |
| POST  | `/groups/:id/gifts/outgoing/purchased` | даритель → `{gifts}`   |
| POST  | `/groups/:id/gifts/incoming/received`  | получатель → `{gifts}` |

Статус один на пару. Отметка дарителя «куплено» у получателя видна как `incoming: purchased`.

## Анонимный чат

На каждого участника приходится две переписки: со своим получателем (`my_role: giver`) и со своим Сантой (`my_role: recipient`).

| Метод | Путь                          | Тело / ответ                                                                                  |
| ----- | ----------------------------- | --------------------------------------------------------------------------------------------- |
| GET   | `/groups/:id/conversations`   | → `{conversations: [{id, my_role, counterpart_name, mitten, unread_count, last_message_at}]}` |
| GET   | `/conversations/:id/messages` | → `{messages: [{id, mine, text, sent_at, client_id}], next_cursor}`                           |
| POST  | `/conversations/:id/messages` | `{text, client_id}` → 201 `{message}`                                                         |
| POST  | `/conversations/:id/read`     | → 204                                                                                         |

Поля переписки:

- `counterpart_name` заполняется только при `my_role: giver`. Для Санты всегда `null`.
- `mitten` — номер варежки 1..6, у одного Санты он постоянный.

Отправка сообщения:

- `client_id` делает повторную отправку безопасной: тот же `client_id` возвращает то же сообщение, а не создаёт второе.
- Длина `text` — от 1 до 2000 символов.
- Фронтенд опрашивает сообщения каждые 4 секунды. Вебсокет можно добавить позже, контракт сообщений не меняется.

## [ML] Помощник подарка

`POST /groups/:id/gift-assessment` принимает тело в одном из двух видов:

- JSON `{kind: "link" | "description", value}`;
- multipart: `kind=photo`, `file`.

Ответ: `{assessment: {score: 0..100, verdict: "good" | "maybe" | "risky", reasons: [{kind: "match" | "conflict" | "budget" | "note", text}], limitations}}`.

Если модель упала или не ответила за 15 секунд, верните 503. Фронтенд покажет «помощник не отвечает» и не сломает остальной экран.
