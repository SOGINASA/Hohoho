# API для фронтенда

Контракт между фронтендом и бэкендом; реализован в `backend/`. Мок-сервер в `src/mocks/handlers/`
отвечает так же и нужен для тестов и работы без бэкенда.

## Где бэкенд строже мока

- После жеребьёвки `exchange_at` можно только отодвинуть: иначе организатор раскрыл бы пары раньше срока (409).
- Если с исключениями остаётся ровно один вариант пар, жеребьёвка отклоняется (422 `draw_impossible`).
- `draw_at` с датой «сегодня» и уже прошедшим временем переносится на 23:59 по времени группы; прошлые даты — 400.
- Прогресс обновляется раз в `PROGRESS_REFRESH_SECONDS` (по умолчанию 3600, `0` — сразу).
- Без настроенного бота `/auth/telegram` и `/auth/telegram/link` отвечают 503.

Базовый путь — `/api`. В dev Vite проксирует его на `http://localhost:5000`.

## Общие правила

- Поля в JSON пишутся в `snake_case`. Id передаются строками.
- Даты передаются в ISO 8601 со смещением, например `2026-12-14T19:00:00+05:00`.
- Деньги передаются **в минимальных единицах**: `budget_minor: 1000000` означает 10 000 ₸. Валюта: `KZT` | `RUB` | `USD`.
- Авторизация идёт через заголовок `Authorization: Bearer <access_token>`.
- Ошибка выглядит так: `{ "error": "Текст для человека", "code": "<код>", "details": {...} }`.
  - `code` и `details` необязательны.
  - Поле `error` фронтенд показывает пользователю как есть, поэтому пишите его по-русски и по-человечески.

| HTTP | `code`                   | Когда                                                                 |
| ---- | ------------------------ | --------------------------------------------------------------------- |
| 400  | `validation`             | Неверные поля; `details` может содержать `{ поле: "текст" }`          |
| 401  | —                        | Нет токена или он истёк; фронтенд один раз вызывает `/auth/refresh`   |
| 403  | `forbidden`              | Пользователь не участник группы или не организатор                    |
| 404  | `not_found`              | Нет группы, кода или переписки                                        |
| 404  | `not_drawn`              | `GET /recipient` до жеребьёвки                                        |
| 403  | `not_revealed`           | `GET /reveal` до раскрытия пар                                        |
| 409  | `conflict`               | Жеребьёвка уже прошла, вступить нельзя и т. п.                        |
| 409  | `too_early`              | Раскрыть пары раньше дня вручения                                     |
| 409  | `telegram_not_connected` | Выбран канал Telegram, но бот не привязан                             |
| 422  | `draw_impossible`        | Исключения не дают провести жеребьёвку; `error` объясняет, кто мешает |
| 422  | `preview_unavailable`    | Страницу по ссылке прочитать не удалось                               |

## Анонимность: что проверяет бэкенд

1. Никакой ответ не раскрывает получателю имя Санты: ни переписка, ни сообщения, ни статусы.
2. `POST /draw` не возвращает пары. Каждый видит только своего получателя через `/recipient`.
3. В `/progress` только числа, и видит его только организатор.
4. Id переписки непрозрачный: по нему нельзя вычислить участников.
5. `sent_at` сообщений Санты получателю приходит округлённым до 5 минут. Отметки «прочитано» и «онлайн» о Санте не отдаются.
6. Пары целиком отдаёт только `GET /reveal`, и только после того, как организатор их раскрыл. До этого — 403 всем, организатору тоже.
7. Спасибо Санте приходит дарителю без имени автора в ответе (он и так знает, кому дарил); получателю имя Санты не отдаётся.

Фронтенд скрывает данные только для удобства интерфейса. Защищает их бэкенд.

## Аккаунт

Базовые:

| Метод  | Путь               | Тело / ответ                                                           |
| ------ | ------------------ | ---------------------------------------------------------------------- |
| POST   | `/auth/register`   | `{email, password, full_name}` → `{user, access_token, refresh_token}` |
| POST   | `/auth/login`      | `{email, password}` → то же                                            |
| POST   | `/auth/refresh`    | refresh-токен в `Authorization` → `{access_token}`                     |
| GET    | `/auth/me`         | → `{data: {user}}`                                                     |
| PUT    | `/auth/profile`    | `{full_name?, avatar_ornament?}` → `{user}`                            |
| DELETE | `/auth/deactivate` | → 204                                                                  |

Профиль, уведомления и Telegram:

| Метод  | Путь                  | Тело / ответ                                                                                      |
| ------ | --------------------- | ------------------------------------------------------------------------------------------------- |
| PUT    | `/auth/notifications` | `{notification_channel: "email" \| "telegram" \| "none"}` → `{user}`; Telegram без привязки — 409 |
| POST   | `/auth/avatar`        | multipart, поле `file`; картинка 256×256 → `{user}`                                               |
| POST   | `/auth/telegram/link` | → `{url, expires_at}`: одноразовая ссылка `https://t.me/<bot>?start=<токен>`, живёт 10 минут      |
| DELETE | `/auth/telegram/link` | отвязать бота → `{user}`; если канал был `telegram`, он становится `email`                        |
| POST   | `/auth/telegram`      | **без входа**: `{init_data}` из Mini App → `{user, access_token, refresh_token}`                  |

`user` выглядит так: `{id, email, nickname, full_name, avatar_ornament: 1..12 | null, avatar_url | null, notification_channel, telegram_connected}`.

### Telegram

- **Привязка.** Бот получает `/start <токен>`, находит пользователя по токену и сохраняет его `chat_id`. После этого `/auth/me` отдаёт `telegram_connected: true`. Фронтенд проверяет это раз в 3 секунды, пока открыт экран привязки, и при возврате на вкладку.
- **Вход из Mini App.** `init_data` — строка `Telegram.WebApp.initData`. Бэкенд **обязан** проверить её подпись: HMAC-SHA256 с ключом `HMAC_SHA256("WebAppData", bot_token)`, и что `auth_date` не старше суток. Затем ищет пользователя по `user.id` из `init_data` или создаёт нового. Мок подпись не проверяет.
- **Приглашение в Mini App.** Ссылка `https://t.me/<bot>/<app>?startapp=K7MQX4` откроет приложение сразу на `/join/K7MQX4`.
- **Текст уведомлений.** Только факт события: «Жеребьёвка прошла», «Новое сообщение от Санты». Без имён и текста сообщений.

## Группы

Объект `group`:
`{id, name, budget_minor, currency, draw_at, exchange_at, timezone, phase, my_role, member_count, invite_code, organizer_name, my_wishlist_filled, reveal}`.

- `phase` — одно из `gathering` | `drawn` | `exchanged` | `archived`.
- `my_role` — `organizer` или `member`.
- `reveal` — `{revealed, available, votes, my_vote}`: раскрыты ли пары, наступил ли день вручения (и была ли жеребьёвка), сколько участников проголосовали «за» и мой голос. Если поля нет, фронтенд считает, что раскрытия нет.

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

Жеребьёвка запускается и автоматически, когда наступает `draw_at`. Алгоритм на сервере —
`backend/services/draw.py`, тесты — `backend/tests/test_draw.py`.

## Вишлист (свой, в каждой группе отдельный)

`wishlist` выглядит так: `{items: [item], do_not_gift, interests, sizes: {clothing, shoes, ring}}`.

`item` — `{id, title, comment, url | null, image_url | null, price_minor | null, currency | null}`. Картинка и цена берутся из превью ссылки и необязательны.

| Метод  | Путь                                 | Тело / ответ                                                                     |
| ------ | ------------------------------------ | -------------------------------------------------------------------------------- |
| GET    | `/groups/:id/wishlist`               | → `{wishlist}`                                                                   |
| POST   | `/groups/:id/wishlist/items`         | `{title, comment?, url?, image_url?, price_minor?, currency?}` → 201 `{item}`    |
| PATCH  | `/groups/:id/wishlist/items/:itemId` | частично → `{item}`                                                              |
| DELETE | `/groups/:id/wishlist/items/:itemId` | → 204                                                                            |
| PUT    | `/groups/:id/wishlist/preferences`   | `{do_not_gift?, interests?, sizes?}` → `{wishlist}`; `interests` до 300 символов |
| POST   | `/link-preview`                      | `{url}` → `{preview: {title, price_minor, currency, image_url, site}}`           |

- Ссылки должны быть только `http(s)`. Локальные адреса и IP отклоняются: это защита от SSRF, потому что бэкенд ходит по ссылке.
- `/link-preview` можно сделать на `ml/gift_ml/link_parser.py`: он уже проверяет, что адрес публичный, и достаёт `title`, `price`, `currency`, `image_url`. Цену нужно перевести в минимальные единицы (`price * 100`). Если страницу прочитать не удалось — 422 `preview_unavailable`; фронтенд тогда просто просит вписать название вручную.
- `image_url` сохраняйте, только если это `https`.
- Вишлист считается заполненным, если есть хотя бы одно желание, «что не дарить» или интересы.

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

В `gifts` также приходят:

- `thanks_received` — спасибо от моего получателя: `{text, photo_url | null, sent_at}` или `null`;
- `thanks_sent` — моё спасибо своему Санте, в том же виде.

| Метод | Путь                 | Тело / ответ                                                                                             |
| ----- | -------------------- | -------------------------------------------------------------------------------------------------------- |
| POST  | `/groups/:id/thanks` | multipart: `text` (1–1000 символов), `photo?` (JPEG до 1280 px, фронтенд уменьшает сам) → 201 `{thanks}` |

Писать спасибо может только получатель и только после отметки «получено», иначе 409. Повторная отправка заменяет прошлое спасибо.

## Раскрытие пар

После дня вручения организатор может раскрыть, кто кому дарил. Участники голосуют «за», но решает организатор.

| Метод | Путь                      | Кто         | Тело / ответ                                                                                     |
| ----- | ------------------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| PUT   | `/groups/:id/reveal/vote` | участник    | `{vote: boolean}` → `{reveal}`; до жеребьёвки или после раскрытия 409                            |
| POST  | `/groups/:id/reveal`      | организатор | → `{reveal}`; раньше `exchange_at` — 409 `too_early`; не организатор — 403. Отменить нельзя      |
| GET   | `/groups/:id/reveal`      | участник    | → `{pairs: [{giver, recipient, gift_status, thanks}]}`; до раскрытия 403 `not_revealed` для всех |

`giver` и `recipient` — `{user_id, display_name, avatar_ornament, avatar_url}`. `thanks` — спасибо, которое `recipient` написал своему Санте, или `null`.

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

Ответ: `{assessment: {score: 0..100, verdict: "good" | "maybe" | "risky", reasons: [{kind: "match" | "conflict" | "budget" | "note", text}], limitations: string | null}}`.

Если модель упала или не ответила за 15 секунд, верните 503. Фронтенд покажет «помощник не отвечает» и не сломает остальной экран.

### Как связать с `ml/`

Модуль в `ml/gift_ml` принимает и отдаёт данные в своём формате. Фронтенд и ML менять не нужно: переводит бэкенд в Flask-обработчике.

**Вход в модель.** Бэкенд сам собирает вишлист получателя из базы и передаёт его вместе с подарком:

| Фронтенд / база                  | `ml/gift_ml`                                         |
| -------------------------------- | ---------------------------------------------------- |
| `kind: "description"`, `value`   | `GiftInput(source="text", text=value)`               |
| `kind: "link"`, `value`          | `GiftInput(source="link", url=value)`                |
| `kind: "photo"`, `file`          | `GiftInput(source="image", image=<байты>)`           |
| `item.url`                       | `WishlistItem.link`                                  |
| `wishlist.interests`             | `Wishlist.interests`                                 |
| `sizes: {clothing, shoes, ring}` | `Wishlist.sizes` — одной строкой, например `"M, 43"` |
| `group.budget_minor`             | `Wishlist.budget = budget_minor / 100`               |

**Выход модели → ответ фронтенду:**

| `Assessment` из `ml/`                       | Ответ фронтенду                                                |
| ------------------------------------------- | -------------------------------------------------------------- |
| `probability` (0..1)                        | `score = round(probability * 100)`                             |
| `verdict`: `likely` / `maybe` / `unlikely`  | `verdict`: `good` / `maybe` / `risky`                          |
| `matches[]` (`wishlist_item`, `similarity`) | `reasons[]` с `kind: "match"`, текст про совпадение с желанием |
| `conflicts[]` с `type: "do_not_gift"`       | `reasons[]` с `kind: "conflict"`, текст из `detail`            |
| `conflicts[]` с `type: "over_budget"`       | `reasons[]` с `kind: "budget"`, текст из `detail`              |
| `reasons[]` (строки)                        | `reasons[]` с `kind: "note"`                                   |
| `limitations[]` (строки)                    | `limitations` — строки через пробел или `null`, если пусто     |
| `gift`, `model_version`                     | не отдаются                                                    |

Пример перевода:

```python
VERDICT = {"likely": "good", "maybe": "maybe", "unlikely": "risky"}

def to_frontend(result: Assessment) -> dict:
    reasons = [{"kind": "match", "text": f"Похоже на «{m.wishlist_item}» из вишлиста"} for m in result.matches]
    reasons += [
        {"kind": "budget" if c.type == "over_budget" else "conflict", "text": c.detail}
        for c in result.conflicts
    ]
    reasons += [{"kind": "note", "text": text} for text in result.reasons]
    return {
        "score": round(result.probability * 100),
        "verdict": VERDICT[result.verdict],
        "reasons": reasons,
        "limitations": " ".join(result.limitations) or None,
    }
```
