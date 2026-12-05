# Hohoho для Android

Обёртка над сайтом https://foodtrack.beast-inside.kz: один WebView на весь экран, Kotlin, без сторонних библиотек.

- Ссылки на сайт и приглашения `hohoho://join/КОД` открываются внутри приложения, остальные ссылки (Telegram, магазины) — во внешних приложениях.
- Работают выбор фото (аватар, «спасибо»), системное «Поделиться», кнопка «Назад», экран «Нет связи» с автоповтором.

## Сборка

Открой папку `android/` в Android Studio и нажми Run. Или из терминала:

```
./gradlew assembleRelease
```

APK появится в `app/build/outputs/apk/release/app-release.apk`. Для показа он подписан отладочным ключом; для Google Play подключи свой keystore в `app/build.gradle.kts`.

Адрес сайта задаётся в `app/build.gradle.kts` (`SITE_URL`) и в `AndroidManifest.xml` (фильтр ссылок).
