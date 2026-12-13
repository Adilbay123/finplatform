# Резервное копирование на бесплатном тарифе Supabase

На бесплатном тарифе нет автоматического восстановления на момент времени (PITR), поэтому делайте копию вручную, например раз в неделю.

1. Supabase → **Project Settings → Database → Connection string** → скопируйте строку `URI` (режим Session).
2. Выполните на компьютере (нужен PostgreSQL client, команда `pg_dump`):
   ```bash
   pg_dump "postgresql://postgres:ПАРОЛЬ@db.xxxx.supabase.co:5432/postgres" --schema=public --data-only -f backup_$(date +%F).sql
   ```
3. Храните файл в надёжном месте (не в публичном репозитории).

Восстановление: сначала `001_schema.sql` и `002_rls_policies.sql`, затем `psql "<строка подключения>" -f backup_ГГГГ-ММ-ДД.sql`.
