/**
 * Понятные сообщения для ошибок Supabase Auth и PostgREST.
 * Сначала смотрим на код ошибки (error.code), затем — на текст (старые версии API).
 * Коды: https://supabase.com/docs/guides/auth/debugging/error-codes
 */
export interface AuthLikeError { message?: string; code?: string; status?: number; name?: string }

export interface MappedError { message: string; code: string }

const BY_CODE: Record<string, string> = {
  invalid_credentials: 'Неверный email или пароль',
  email_not_confirmed: 'Email ещё не подтверждён. Откройте письмо и перейдите по ссылке или отправьте письмо ещё раз.',
  otp_expired: 'Ссылка из письма устарела или уже использована. Отправьте письмо ещё раз.',
  otp_disabled: 'Вход по ссылке отключён',
  flow_state_expired: 'Ссылка из письма устарела. Отправьте письмо ещё раз.',
  flow_state_not_found: 'Ссылку нужно открыть на том же устройстве и в том же браузере, где вы регистрировались. Если почта уже подтверждена — просто войдите.',
  bad_code_verifier: 'Ссылку нужно открыть на том же устройстве и в том же браузере, где вы регистрировались. Если почта уже подтверждена — просто войдите.',
  user_already_exists: 'Пользователь с таким email уже существует',
  email_exists: 'Пользователь с таким email уже существует',
  weak_password: 'Пароль слишком простой: минимум 8 символов, буквы и цифры',
  same_password: 'Новый пароль должен отличаться от старого',
  signup_disabled: 'Регистрация новых пользователей отключена',
  email_provider_disabled: 'Вход по email отключён в настройках Supabase',
  email_address_invalid: 'Некорректный email',
  email_address_not_authorized: 'Отправка писем на этот адрес не разрешена. Настройте SMTP в Supabase.',
  over_email_send_rate_limit: 'Письма отправлялись слишком часто. Подождите несколько минут и повторите.',
  over_request_rate_limit: 'Слишком много попыток. Подождите минуту и повторите.',
  user_banned: 'Аккаунт заблокирован администратором.',
  user_not_found: 'Пользователь не найден',
  session_not_found: 'Сессия истекла. Войдите снова.',
  session_expired: 'Сессия истекла. Войдите снова.',
  refresh_token_not_found: 'Сессия истекла. Войдите снова.',
  refresh_token_already_used: 'Сессия истекла. Войдите снова.',
  reauthentication_needed: 'Для смены пароля войдите заново',
  validation_failed: 'Проверьте правильность введённых данных',
  unexpected_failure: 'Ошибка сервера авторизации. Повторите позже.',
  // PostgREST / PostgreSQL
  '42501': 'Нет прав доступа к данным. Администратору базы нужно выполнить database/setup.sql (раздел GRANT).',
  PGRST205: 'Таблицы базы данных не найдены. Выполните database/setup.sql в Supabase.',
  PGRST301: 'Сессия истекла. Войдите снова.',
};

export function mapAuthError(e: AuthLikeError | null | undefined): MappedError {
  const code = e?.code ?? '';
  const m = e?.message ?? '';
  if (code && BY_CODE[code]) return { code, message: BY_CODE[code] };
  if (/Invalid login credentials/i.test(m)) return { code: 'invalid_credentials', message: BY_CODE.invalid_credentials };
  if (/Email not confirmed/i.test(m)) return { code: 'email_not_confirmed', message: BY_CODE.email_not_confirmed };
  if (/already registered|already exists/i.test(m)) return { code: 'user_already_exists', message: BY_CODE.user_already_exists };
  if (/expired|invalid.*(token|otp|link)/i.test(m)) return { code: 'otp_expired', message: BY_CODE.otp_expired };
  if (/code verifier|code_verifier/i.test(m)) return { code: 'bad_code_verifier', message: BY_CODE.bad_code_verifier };
  if (/Database error saving new user/i.test(m)) return { code: 'signup_db', message: 'Не удалось создать аккаунт: регистрация закрыта администратором или база данных не настроена.' };
  if (/Регистрация временно закрыта/i.test(m)) return { code: 'signup_closed', message: 'Регистрация временно закрыта администратором.' };
  if (/Failed to fetch|NetworkError|Load failed|fetch failed/i.test(m)) return { code: 'network', message: 'Нет соединения с сервером. Проверьте интернет и повторите.' };
  if (/permission denied/i.test(m)) return { code: '42501', message: BY_CODE['42501'] };
  if (/row-level security/i.test(m)) return { code: 'rls', message: 'Недостаточно прав для этого действия' };
  if (/rate limit/i.test(m)) return { code: 'over_request_rate_limit', message: BY_CODE.over_request_rate_limit };
  if (/schema cache|does not exist/i.test(m)) return { code: 'PGRST205', message: BY_CODE.PGRST205 };
  return { code: code || 'unknown', message: m || 'Неизвестная ошибка' };
}

/** Коды, при которых пользователю нужна кнопка «Отправить письмо ещё раз» */
export const RESEND_CODES = new Set(['email_not_confirmed', 'otp_expired', 'flow_state_expired']);
