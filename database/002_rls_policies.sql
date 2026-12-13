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
