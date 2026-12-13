/**
 * Разбор адреса, по которому пользователь вернулся из письма Supabase
 * (подтверждение почты, восстановление пароля) — до того как запустится роутер.
 *
 * Возможные формы:
 *   https://site/?flow=confirm&code=…                    — успешный PKCE-переход
 *   https://site/?flow=recovery&code=…                   — восстановление пароля
 *   https://site/?error=access_denied&error_code=otp_expired&error_description=…
 *   https://site/#error=access_denied&error_code=otp_expired&…   (ошибка в хеше)
 *   https://site/#access_token=…&refresh_token=…&type=signup     (неявный поток)
 *   kg.finplatform.app://auth?flow=confirm&code=…        — то же в Android-приложении
 */
export interface AuthCallback {
  flow: 'confirm' | 'recovery' | 'unknown';
  code?: string;
  /** Идентификатор PKCE-потока, который Supabase добавляет к адресу возврата (sb_flow_id) */
  flowId?: string;
  accessToken?: string;
  refreshToken?: string;
  errorCode?: string;
  errorDescription?: string;
}

export function parseAuthCallback(href: string): AuthCallback | null {
  let url: URL;
  try { url = new URL(href); } catch { return null; }
  const params = new URLSearchParams(url.search);
  // В хеше может быть маршрут приложения (#/login) — смотрим только на «#ключ=значение»
  const rawHash = url.hash.replace(/^#\/?/, '');
  const hashQuery = rawHash.includes('?') ? rawHash.slice(rawHash.indexOf('?') + 1) : rawHash;
  if (/(^|&)(error|access_token|code|error_code)=/.test(hashQuery)) new URLSearchParams(hashQuery).forEach((v, k) => { if (!params.has(k)) params.set(k, v); });

  const code = params.get('code') ?? undefined;
  const errorCode = params.get('error_code') ?? (params.get('error') ? params.get('error')! : undefined);
  const accessToken = params.get('access_token') ?? undefined;
  const refreshToken = params.get('refresh_token') ?? undefined;
  if (!code && !errorCode && !accessToken) return null;

  const flowParam = params.get('flow');
  const type = params.get('type');
  const flow = flowParam === 'recovery' || type === 'recovery' ? 'recovery' : flowParam === 'confirm' || type === 'signup' || type === 'email' ? 'confirm' : 'unknown';
  return {
    flow, code, flowId: params.get('sb_flow_id') ?? undefined, accessToken, refreshToken,
    errorCode: errorCode === 'access_denied' && params.get('error_code') ? params.get('error_code')! : errorCode,
    errorDescription: params.get('error_description')?.replace(/\+/g, ' ') ?? undefined,
  };
}

/** Убирает служебные параметры из адресной строки, оставляя маршрут приложения */
export function cleanAuthParams(route: string) {
  try { window.history.replaceState(null, '', `${window.location.pathname}#${route}`); } catch { /* в некоторых WebView недоступно */ }
}
