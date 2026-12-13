# Сборка Android APK

APK собирается из того же React-кода через Capacitor. Название (ФинПлатформа), id (`kg.finplatform.app`), зелёная иконка, заставка и разрешения (INTERNET, RECORD_AUDIO для голосового ввода, USE_BIOMETRIC для входа по блокировке телефона) уже настроены в папке `android/`.

В APK работают функции, которых нет в браузере: системное распознавание речи Android (кыргызский язык зависит от установленного на телефоне сервиса Google) и вход по отпечатку пальца, лицу или PIN-коду.

> Важно: перед сборкой заполните `frontend/.env` ключами Supabase. Иначе APK будет работать в локальном режиме — без облачной базы и синхронизации.

## Вариант А. GitHub Actions (без Android Studio)

1. Загрузите проект на GitHub (см. `docs/install.md`, раздел 5).
2. В репозитории: **Settings → Secrets and variables → Actions → New repository secret** — добавьте `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY` (и при наличии `VITE_API_URL`).
3. **Actions → «Сборка Android APK» → Run workflow**.
4. Через 5–10 минут откройте запуск → **Artifacts → FinPlatform-apk** → скачайте архив с `FinPlatform.apk`.

## Вариант Б. Android Studio на своём компьютере

```bash
cd frontend
npm install
npm run build          # собирает веб-часть в frontend/dist
npx cap sync android   # копирует её в android/
npx cap open android   # открывает проект в Android Studio
```

В Android Studio дождитесь окончания Gradle Sync, затем **Build → Build App Bundle(s) / APK(s) → Build APK(s)**. Файл: `android/app/build/outputs/apk/debug/app-debug.apk`.

Проверка на эмуляторе: **Device Manager → Create device → Pixel 8 → Run ▶**.

## Подписанный релизный APK (необязательно)

```bash
keytool -genkey -v -keystore finplatform.jks -keyalg RSA -keysize 2048 -validity 10000 -alias finplatform
```

Android Studio → **Build → Generate Signed App Bundle / APK → APK** → выберите `finplatform.jks`. Файл ключа и пароль храните отдельно и не добавляйте в Git.

## Распространение через Google Drive

1. Загрузите `FinPlatform.apk` в Google Drive → **Открыть доступ → Все, у кого есть ссылка**.
2. На телефоне откройте ссылку → скачать → открыть файл.
3. Android попросит разрешить установку из этого источника: **Настройки → Разрешить из этого источника** → **Установить**.

## Обновление приложения после изменений кода

```bash
cd frontend
npm run build && npx cap sync android
```

Затем снова соберите APK (вариант А или Б). Увеличьте `versionCode` и `versionName` в `android/app/build.gradle`, чтобы телефон установил обновление поверх старой версии.
