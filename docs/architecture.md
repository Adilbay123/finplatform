# Архитектура

Один React-код обслуживает три клиента: браузер, Android (Capacitor) и iPhone (PWA). Данные хранятся в одной облачной базе Supabase, поэтому изменения на телефоне появляются на компьютере (Realtime-подписка на таблицу `transactions` + обновление при возврате в приложение и восстановлении сети).

```
Браузер ─┐
APK ─────┼─► React (UI → хуки/ViewModel → Repository) ─┬─► Supabase: Auth, PostgreSQL + RLS, Realtime
PWA ─────┘                                              └─► Express API (Vercel) ── service_role ─► Supabase
```

## Слои frontend

| Слой | Папка | Ответственность |
| --- | --- | --- |
| UI | `src/pages`, `src/components` | экраны и компоненты, повторяют макеты Figma |
| Логика представления | `src/hooks` | состояние, загрузка, ошибки, тема, уведомления-тосты |
| Repository | `src/repositories` | единый интерфейс `DataApi`; реализации `supabase.ts` (облако) и `local.ts` (браузер) |
| Модели | `src/models/types.ts` | Profile, Category, Transaction, AppNotification, AuditLog, SystemSettings |
| Токены | `src/styles/tokens.css`, `tailwind.config.js` | значения из переменных Figma |

`src/repositories/index.ts` выбирает реализацию: есть ключи Supabase → облако, нет → локальный режим.

## Язык, голос, блокировка

- `src/i18n` — русский (ключи) и кыргызский словарь `ky.ts`; даты на кыргызском форматируются вручную, потому что в части WebView нет данных локали `ky`.
- `src/lib/voice.ts` — распознавание речи: в APK плагин `@capacitor-community/speech-recognition`, в браузере Web Speech API; язык `ru-RU` или `ky-KG` по выбранному интерфейсу.
- `src/lib/voiceParse.ts` — разбор фразы: сумма (цифры, «тысяч», «миң», «5к»), доход или расход по ключевым словам, категория по названию или ключевым словам на двух языках.
- `src/lib/appLock.ts`, `src/components/AppLock.tsx` — вход по блокировке телефона (плагин `@capgo/capacitor-native-biometric`, жизненный цикл — `@capacitor/app`).

## База данных

Таблицы: `roles`, `profiles` (1:1 с `auth.users`), `categories`, `transactions`, `settings`, `notifications`, `audit_logs`.

Триггеры:
- `handle_new_user` — профиль, 10 категорий по умолчанию, приветствие; первый пользователь — admin; проверка «регистрация закрыта»;
- `protect_profile_fields` — запрет менять себе роль/блокировку; уведомления и журнал при действиях администратора;
- `check_transaction` — категория принадлежит пользователю и совпадает по типу;
- `log_transaction`, `fill_audit_email` — журналирование.

RLS: пользователь работает только со своими строками; заблокированный не может изменять данные; администратор читает профили и журнал, но не чужие операции (сводка — через функцию `admin_user_stats()`).

## Обработка ошибок соединения

Ошибки Supabase переводятся на русский (`fail()` в `supabase.ts`), экраны показывают баннер «Повторить», данные перезагружаются при событиях `focus` и `online`.

## Соответствие Figma

См. `figma/README.md`.
