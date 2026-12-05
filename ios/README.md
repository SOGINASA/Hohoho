# Hohoho для iOS

Нативное приложение на SwiftUI. iOS 18+, на iOS 26 панели становятся Liquid Glass.

## Запуск

1. Открой `Hohoho.xcodeproj` в Xcode.
2. Выбери схему **Hohoho** и симулятор iPhone, нажми ⌘R.
3. Для запуска на своём iPhone: Signing & Capabilities → Team → свой Apple ID.

Проект собирается из `project.yml` через [xcodegen](https://github.com/yonaskolb/XcodeGen): после добавления файлов выполни `xcodegen generate`.

## Сервер

По умолчанию работает **демо-сервер внутри приложения**: он без сети отвечает по тому же контракту, что и бэкенд (`frontend/docs/api-contract.md`). Данные хранятся на телефоне. На экране входа есть демо-аккаунты, у всех пароль `demo1234`:

| Аккаунт | Роль |
|---|---|
| aigerim@demo.kz | организатор обеих групп |
| boris@demo.kz | участник, вишлист заполнен |
| vika@demo.kz | участник |
| gosha@demo.kz | новичок с пустым вишлистом |

Переключиться на настоящий Flask можно на экране входа (кнопка «Демо-сервер») или в Профиле → Сервер. Для телефона указывай IP компьютера, например `http://192.168.1.10:5000/api`.

## Уведомления

Колокольчик на экране «Группы» — центр уведомлений; там же кнопка «Включить», которая один раз спрашивает разрешение iOS.
Пока приложение открыто, новые события проверяются раз в минуту, в фоне — системной фоновой проверкой (`DeviceNotifications.swift`).
Мгновенные пуши через APNs работают, если на сервере задан ключ `APNS_*` и сборка подписана платным аккаунтом
с возможностью Push Notifications (добавь её в Signing & Capabilities).

## Готовая сборка

GitHub Actions (`.github/workflows/apps.yml`) собирает `Hohoho-unsigned.ipa` без подписи и кладёт в Releases:
`https://github.com/SOGINASA/Hohoho/releases/latest/download/Hohoho-unsigned.ipa`.
Поставить на iPhone — через AltStore или Sideloadly своим Apple ID (бесплатный аккаунт — на 7 дней).

## Ссылки-приглашения

`hohoho://join/K7MQX4` открывает приглашение в группу. Если пользователь ещё не вошёл, приглашение откроется сразу после входа.

## Отладка

Аргументы запуска (Edit Scheme → Arguments), работают только в Debug:

- `-demoUser aigerim` — сразу войти под демо-аккаунтом;
- `-resetDemo YES` — вернуть демо-данные к исходным;
- `-openTab groups|join|profile` — открыть вкладку;
- `-openGroup g2 -openScreen recipient` — открыть группу и экран в ней (`recipient`, `wishlist`, `chat`, `members`, `draw`, `settings`, `reveal`, `assistant`).

## Тесты

⌘U в Xcode или:

```
xcodebuild -scheme Hohoho -destination 'platform=iOS Simulator,name=iPhone 17 Pro' test
```
