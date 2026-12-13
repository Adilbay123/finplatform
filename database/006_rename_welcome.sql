-- Ребрендинг: приветствие новым пользователям «Добро пожаловать в Тыйын».
-- Меняет только текст внутри текущей функции handle_new_user, остальное тело остаётся как есть.
do $$
declare
  def text := pg_get_functiondef('public.handle_new_user()'::regprocedure);
begin
  if position('Добро пожаловать в ФинПлатформу' in def) > 0 then
    execute replace(def, 'Добро пожаловать в ФинПлатформу', 'Добро пожаловать в Тыйын');
  end if;
end $$;

select position('Добро пожаловать в Тыйын' in pg_get_functiondef('public.handle_new_user()'::regprocedure)) > 0 as welcome_updated;
