# Установка и запуск

## 1. Что установить на компьютер

| Программа | Зачем | Где взять |
| --- | --- | --- |
| Node.js 24 LTS | запуск frontend, backend и Capacitor (Capacitor 9 требует Node 24+) | https://nodejs.org |
| Git | контроль версий | https://git-scm.com |
| Visual Studio Code | редактор | https://code.visualstudio.com |
| Android Studio | сборка APK на своём компьютере (необязательно, есть GitHub Actions) | https://developer.android.com/studio |

Проверка в терминале VS Code (`Ctrl + ~`):

```bash
node -v    # v24.x
npm -v
git --version
```

## 2. Облачная база Supabase (бесплатно)

1. Зарегистрируйтесь на https://supabase.com → **New project**. Регион — ближайший (например, Frankfurt). Запишите пароль базы.
2. **SQL Editor → New query** → вставьте всё содержимое `database/setup.sql` → **Run** (это схема и политики безопасности в одном файле; по отдельности — `001_schema.sql` и `002_rls_policies.sql`).
3. Для учебной проверки можно отключить подтверждение почты: **Authentication → Sign In / Providers → Email → Confirm email** — выкл. Тогда вход работает сразу после регистрации.
4. **Authentication → URL Configuration**:
   - Site URL — адрес сайта (например, `https://finplatform.vercel.app`, для разработки `http://localhost:5173`);
   - Redirect URLs — добавьте оба адреса.
5. **Project Settings → API Keys**: скопируйте `Project URL` и публичный ключ `sb_publishable_…` (в старых проектах — `anon public`). Для backend нужен секретный ключ (`sb_secret_…` или `service_role`) — только на сервере.

> Первый пользователь, который зарегистрируется, автоматически станет администратором. Назначить администратора вручную — `database/003_make_admin.sql`.

## 3. Frontend

```bash
cd frontend
cp .env.example .env      # Windows: copy .env.example .env
# впишите VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev               # http://localhost:5173
```

Команды:

| Команда | Что делает |
| --- | --- |
| `npm run dev` | режим разработки с автообновлением |
| `npm run build` | проверка типов и сборка в `frontend/dist` |
| `npm run preview` | просмотр собранной версии |
| `npm run build:single` | один файл `dist-single/index.html` (для демонстрации) |

## 4. Backend (Express API)

Нужен для REST API и блокировки пользователей на уровне Supabase Auth. Без него приложение тоже работает: обычные операции идут напрямую в Supabase под защитой RLS.

```bash
cd backend
cp .env.example .env      # впишите SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev               # http://localhost:4000/api/health
```

Во `frontend/.env` укажите `VITE_API_URL=http://localhost:4000`.

## 5. Публикация в интернете (Vercel, бесплатно)

1. Загрузите проект на GitHub:
   ```bash
   git init
   git add .
   git commit -m "ФинПлатформа: первая версия"
   git branch -M main
   git remote add origin https://github.com/<логин>/finplatform.git
   git push -u origin main
   ```
2. На https://vercel.com → **Add New → Project** → выберите репозиторий.
3. Frontend: Root Directory `frontend`, Framework `Vite`, переменные `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_URL`.
4. Backend (отдельный проект Vercel): Root Directory `backend`, переменные из `backend/.env.example`.
5. Адрес сайта добавьте в Supabase → Authentication → URL Configuration.

## 6. PWA на iPhone

Откройте сайт в Safari → «Поделиться» → «На экран „Домой“». Приложение откроется без адресной строки, с иконкой ФинПлатформы.
