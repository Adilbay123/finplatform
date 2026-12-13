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
