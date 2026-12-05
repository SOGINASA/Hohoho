# Hohoho для Android

Обёртка над сайтом https://foodtrack.beast-inside.kz: один WebView на весь экран, Kotlin, без сторонних библиотек.

- Ссылки на сайт и приглашения `hohoho://join/КОД` открываются внутри приложения, остальные ссылки (Telegram, магазины) — во внешних приложениях.
- Работают выбор фото (аватар, «спасибо»), системное «Поделиться», кнопка «Назад», экран «Нет связи» с автоповтором.
- Уведомления: на сайте в колокольчике включается переключатель «Уведомления на устройстве» — приложение спрашивает
  разрешение Android и дальше само раз в ~15 минут проверяет новые события (`Notifications.kt`, без Firebase).

## Сборка

Открой папку `android/` в Android Studio и нажми Run. Или из терминала:

```
./gradlew assembleRelease
```

APK появится в `app/build/outputs/apk/release/app-release.apk`. Без ключа он подписан отладочным.

Готовый APK собирает GitHub Actions (`.github/workflows/apps.yml`) и выкладывает в Releases:
`https://github.com/SOGINASA/Hohoho/releases/latest/download/Hohoho.apk`. Чтобы новые версии ставились поверх старых,
задай в секретах репозитория постоянный ключ: `ANDROID_KEYSTORE_BASE64` (keystore в base64), `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

Проверка с локальным сервером из эмулятора: `./gradlew assembleDebug -PsiteUrl=http://10.0.2.2:5173`
(отладочная сборка разрешает http только для 10.0.2.2 и localhost).

Адрес сайта задаётся в `app/build.gradle.kts` (`SITE_URL`) и в `AndroidManifest.xml` (фильтр ссылок).
