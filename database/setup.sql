-- ФинПлатформа: полная установка базы (схема + Row Level Security + права доступа).
-- Supabase → SQL Editor → New query → вставить всё → Run. Можно запускать повторно.

-- =====================================================================
-- ФинПлатформа — схема базы данных PostgreSQL (Supabase)
-- Выполнить целиком в Supabase: SQL Editor → New query → Run.
-- Скрипт можно запускать повторно: объекты создаются «если не существуют».
-- Пароли хранит Supabase Auth (таблица auth.users) в виде bcrypt-хеша;
-- в этой схеме паролей нет.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Роли ----------
create table if not exists public.roles (
  name        text primary key,
  description text not null,
  permissions text[] not null default '{}'
);
insert into public.roles (name, description, permissions) values
  ('user',  'Пользователь',  array['own.read','own.write','reports.own']),
  ('admin', 'Администратор', array['own.read','own.write','reports.own','users.read','users.role','users.block','settings.write','logs.read'])
on conflict (name) do update set description = excluded.description, permissions = excluded.permissions;

-- ---------- Профили (1:1 с auth.users) ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  full_name  text not null default '',
  role       text not null default 'user' references public.roles(name),
  currency   text not null default 'KGS' check (currency in ('KGS','RUB','USD','EUR','KZT')),
  theme      text not null default 'light' check (theme in ('light','dark')),
  is_blocked boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Категории ----------
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 60),
  type       text not null check (type in ('income','expense')),
  color      text not null default '#3D68F0' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);
create index if not exists categories_user_idx on public.categories(user_id);

-- ---------- Операции ----------
create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  type        text not null check (type in ('income','expense')),
  amount      numeric(14,2) not null check (amount > 0 and amount <= 1000000000),
  date        date not null check (date <= current_date + 1),
  comment     text not null default '' check (char_length(comment) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists transactions_user_date_idx on public.transactions(user_id, date desc);

-- ---------- Настройки системы (ключ — значение) ----------
create table if not exists public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.settings (key, value)
values ('system', '{"registrationOpen": true, "defaultCurrency": "KGS", "maintenanceMessage": ""}')
on conflict (key) do nothing;

-- ---------- Уведомления ----------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null,
  body       text not null default '',
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

-- ---------- Журнал действий ----------
create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid default auth.uid() references public.profiles(id) on delete set null,
  actor_email text,
  action      text not null check (char_length(action) <= 100),
  entity      text not null check (char_length(entity) <= 40),
  details     text not null default '' check (char_length(details) <= 300),
  created_at  timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);

-- =====================================================================
-- Вспомогательные функции
-- =====================================================================
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not is_blocked);
$$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not is_blocked);
$$;

-- Новый пользователь: профиль, категории по умолчанию, приветствие.
-- Первый зарегистрированный пользователь становится администратором.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  s jsonb;
  first_user boolean;
begin
  select value into s from public.settings where key = 'system';
  select not exists (select 1 from public.profiles) into first_user;
  if not first_user and coalesce((s->>'registrationOpen')::boolean, true) = false then
    raise exception 'Регистрация временно закрыта администратором';
  end if;

  insert into public.profiles (id, email, full_name, role, currency)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''),
          case when first_user then 'admin' else 'user' end,
          coalesce(s->>'defaultCurrency', 'KGS'));

  insert into public.categories (user_id, name, type, color) values
    (new.id, 'Зарплата', 'income', '#16A34A'), (new.id, 'Подработка', 'income', '#0EA5A4'), (new.id, 'Подарки', 'income', '#7C5CFC'),
    (new.id, 'Продукты', 'expense', '#3D68F0'), (new.id, 'Транспорт', 'expense', '#D97706'), (new.id, 'Жильё и связь', 'expense', '#7C5CFC'),
    (new.id, 'Кафе и рестораны', 'expense', '#DC2626'), (new.id, 'Здоровье', 'expense', '#0EA5A4'), (new.id, 'Развлечения', 'expense', '#E11D74'),
    (new.id, 'Другое', 'expense', '#64748B');

  insert into public.notifications (user_id, title, body)
  values (new.id, 'Добро пожаловать в ФинПлатформу', 'Добавьте первую операцию, чтобы увидеть баланс и статистику.');

  insert into public.audit_logs (actor_id, actor_email, action, entity, details)
  values (new.id, new.email, 'Регистрация', 'auth', case when first_user then 'Первый пользователь — назначен администратором' else '' end);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Защита от повышения прав: обычный пользователь не может менять role, is_blocked, email.
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Изменения из SQL Editor или сервера с service_role (auth.uid() пуст) разрешены
  if auth.uid() is null then return new; end if;
  if not public.is_admin() then
    if new.role is distinct from old.role or new.is_blocked is distinct from old.is_blocked or new.email is distinct from old.email then
      raise exception 'Недостаточно прав для изменения роли или статуса';
    end if;
  else
    if new.id = auth.uid() and (new.role <> 'admin' or new.is_blocked) then
      raise exception 'Нельзя снять с себя роль администратора или заблокировать себя';
    end if;
    if new.role is distinct from old.role then
      insert into public.notifications (user_id, title, body)
      values (new.id, 'Изменена роль', 'Администратор назначил вам роль «' || case new.role when 'admin' then 'Администратор' else 'Пользователь' end || '».');
      insert into public.audit_logs (action, entity, details, actor_email)
      values ('Смена роли', 'profiles', new.email || ' → ' || new.role, (select email from public.profiles where id = auth.uid()));
    end if;
    if new.is_blocked is distinct from old.is_blocked then
      if not new.is_blocked then
        insert into public.notifications (user_id, title, body) values (new.id, 'Доступ восстановлен', 'Администратор разблокировал ваш аккаунт.');
      end if;
      insert into public.audit_logs (action, entity, details, actor_email)
      values (case when new.is_blocked then 'Блокировка пользователя' else 'Разблокировка пользователя' end, 'profiles', new.email,
              (select email from public.profiles where id = auth.uid()));
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Операция должна ссылаться на категорию того же пользователя и того же типа.
create or replace function public.check_transaction() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.categories c where c.id = new.category_id and c.user_id = new.user_id and c.type = new.type) then
    raise exception 'Категория не найдена или не соответствует типу операции';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists transactions_check on public.transactions;
create trigger transactions_check before insert or update on public.transactions
  for each row execute function public.check_transaction();

-- Журналирование операций
create or replace function public.log_transaction() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  em text := (select email from public.profiles where id = auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs (actor_email, action, entity, details)
    values (em, 'Добавлена операция', 'transactions', case new.type when 'income' then 'Доход ' else 'Расход ' end || new.amount);
  elsif tg_op = 'UPDATE' then
    insert into public.audit_logs (actor_email, action, entity, details) values (em, 'Изменена операция', 'transactions', 'Сумма ' || new.amount);
  else
    insert into public.audit_logs (actor_email, action, entity, details) values (em, 'Удалена операция', 'transactions', 'Сумма ' || old.amount);
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists transactions_log on public.transactions;
create trigger transactions_log after insert or update or delete on public.transactions
  for each row execute function public.log_transaction();

-- Подставляем email автора в журнал, если клиент его не передал
create or replace function public.fill_audit_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.actor_email is null then new.actor_email := (select email from public.profiles where id = auth.uid()); end if;
  return new;
end $$;
drop trigger if exists audit_fill_email on public.audit_logs;
create trigger audit_fill_email before insert on public.audit_logs for each row execute function public.fill_audit_email();

-- Сводная статистика для админ-панели (без доступа к отдельным операциям)
create or replace function public.admin_user_stats()
returns table (user_id uuid, tx_count bigint, income numeric, expense numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Недостаточно прав'; end if;
  return query
    select p.id, count(t.id),
           coalesce(sum(t.amount) filter (where t.type = 'income'), 0),
           coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)
    from public.profiles p left join public.transactions t on t.user_id = p.id
    group by p.id;
end $$;

-- Синхронизация в реальном времени между устройствами
do $$ begin
  alter publication supabase_realtime add table public.transactions;
exception when duplicate_object then null; when undefined_object then null;
end $$;

-- =====================================================================
-- ФинПлатформа — Row Level Security
-- Каждый пользователь видит и меняет только свои строки.
-- Заблокированный пользователь не может ничего изменять.
-- Администратор видит профили и журнал, но НЕ отдельные операции других людей.
-- =====================================================================

alter table public.roles         enable row level security;
alter table public.profiles      enable row level security;
alter table public.categories    enable row level security;
alter table public.transactions  enable row level security;
alter table public.settings      enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs    enable row level security;

-- Удаляем старые политики, чтобы скрипт можно было запускать повторно
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('roles','profiles','categories','transactions','settings','notifications','audit_logs')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- roles: читать могут все вошедшие
create policy roles_read on public.roles for select to authenticated using (true);

-- profiles
create policy profiles_select_own   on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update_own   on public.profiles for update to authenticated using (id = auth.uid() and public.is_active_user()) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- categories
create policy categories_select on public.categories for select to authenticated using (user_id = auth.uid());
create policy categories_insert on public.categories for insert to authenticated with check (user_id = auth.uid() and public.is_active_user());
create policy categories_update on public.categories for update to authenticated using (user_id = auth.uid() and public.is_active_user()) with check (user_id = auth.uid());
create policy categories_delete on public.categories for delete to authenticated using (user_id = auth.uid() and public.is_active_user());

-- transactions
create policy transactions_select on public.transactions for select to authenticated using (user_id = auth.uid());
create policy transactions_insert on public.transactions for insert to authenticated with check (user_id = auth.uid() and public.is_active_user());
create policy transactions_update on public.transactions for update to authenticated using (user_id = auth.uid() and public.is_active_user()) with check (user_id = auth.uid());
create policy transactions_delete on public.transactions for delete to authenticated using (user_id = auth.uid() and public.is_active_user());

-- settings: читают все вошедшие (объявление, валюта), меняет только администратор
create policy settings_read  on public.settings for select to authenticated using (true);
create policy settings_write on public.settings for insert to authenticated with check (public.is_admin());
create policy settings_upd   on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- notifications: только свои
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- audit_logs: писать можно только от своего имени, читать — администратору
create policy audit_insert on public.audit_logs for insert to authenticated with check (actor_id = auth.uid());
create policy audit_select on public.audit_logs for select to authenticated using (public.is_admin());

-- Запрет анонимного доступа к RPC статистики
revoke execute on function public.admin_user_stats() from anon, public;
grant execute on function public.admin_user_stats() to authenticated;

-- =====================================================================
-- ФинПлатформа — права доступа к таблицам (GRANT) и восстановление профилей.
-- В новых проектах Supabase таблицы в схеме public не получают права
-- автоматически, поэтому без этого скрипта вошедший пользователь получает
-- «permission denied for table profiles». RLS при этом остаётся включённой:
-- GRANT разрешает обращаться к таблице, а политики решают, какие строки видны.
-- Анонимный (не вошедший) пользователь доступа к таблицам не получает.
-- =====================================================================

grant usage on schema public to authenticated, service_role;
revoke all on all tables in schema public from anon;
-- TRUNCATE обходит RLS, REFERENCES и TRIGGER приложению не нужны — снимаем, если были выданы раньше
revoke truncate, references, trigger on all tables in schema public from authenticated;

grant select                         on public.roles         to authenticated;
grant select, update                 on public.profiles      to authenticated;
grant select, insert, update, delete on public.categories    to authenticated;
grant select, insert, update, delete on public.transactions  to authenticated;
grant select, insert, update         on public.settings      to authenticated;
grant select, update, delete         on public.notifications to authenticated;
grant select, insert                 on public.audit_logs    to authenticated;

-- Функции, которые используются в политиках RLS и в админ-панели
grant execute on function public.is_admin()         to authenticated;
grant execute on function public.is_active_user()   to authenticated;
grant execute on function public.admin_user_stats() to authenticated;

-- Сервер (backend) работает с ключом service_role
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Профили для пользователей, которые зарегистрировались до выдачи прав
-- (у них есть запись в auth.users, но нет профиля и категорий)
insert into public.profiles (id, email, full_name, role)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', ''), 'user'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

insert into public.categories (user_id, name, type, color)
select p.id, c.name, c.type, c.color
from public.profiles p
cross join (values
  ('Зарплата','income','#16A34A'), ('Подработка','income','#0EA5A4'), ('Подарки','income','#7C5CFC'),
  ('Продукты','expense','#3D68F0'), ('Транспорт','expense','#D97706'), ('Жильё и связь','expense','#7C5CFC'),
  ('Кафе и рестораны','expense','#DC2626'), ('Здоровье','expense','#0EA5A4'), ('Развлечения','expense','#E11D74'),
  ('Другое','expense','#64748B')) as c(name, type, color)
where not exists (select 1 from public.categories x where x.user_id = p.id);

-- Если администратора ещё нет — им становится самый первый зарегистрированный
update public.profiles set role = 'admin'
where id = (select id from public.profiles order by created_at limit 1)
  and not exists (select 1 from public.profiles where role = 'admin');
