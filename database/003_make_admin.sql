-- Назначить администратора вручную (если первый пользователь уже зарегистрирован
-- или нужен ещё один администратор). Замените email и выполните в SQL Editor.
update public.profiles set role = 'admin' where email = 'your-email@example.com';
