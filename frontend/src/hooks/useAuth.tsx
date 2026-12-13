import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import type { Profile } from '../models/types';
import { api } from '../repositories';
import type { AuthCallbackResult } from '../repositories/api';
import { cleanAuthParams, parseAuthCallback, type AuthCallback } from '../lib/authCallback';
import { applyTheme } from './useTheme';

// Адрес возврата из письма Supabase разбираем сразу при загрузке — до того, как HashRouter
// примет «#error=…&error_code=otp_expired» за адрес страницы.
const initialCallback = typeof window !== 'undefined' ? parseAuthCallback(window.location.href) : null;
if (initialCallback) cleanAuthParams(callbackRoute(initialCallback));
// Ссылку обрабатываем ровно один раз (AuthProvider перерисовывается, например, при смене языка)
let pendingCallback = initialCallback;

// Ссылка открыта во вкладке, где приложение уже запущено: меняется только хеш.
// Слушатель регистрируется при загрузке модуля — раньше роутера, который иначе
// успел бы превратить «#error=…» в «#/».
type CallbackListener = (cb: AuthCallback) => void;
const callbackListeners = new Set<CallbackListener>();
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const cb = parseAuthCallback(window.location.href);
    if (!cb) return;
    cleanAuthParams(callbackRoute(cb));
    callbackListeners.forEach((l) => l(cb));
  });
}

/** Куда открыть приложение после ссылки: смена пароля, Dashboard (он сам отправит на вход без сессии) или вход с ошибкой */
function callbackRoute(cb: { flow: string; errorCode?: string }) {
  if (cb.errorCode) return '/login';
  return cb.flow === 'recovery' ? '/reset-password' : '/';
}

interface AuthState {
  profile: Profile | null;
  loading: boolean;
  setProfile: (p: Profile | null) => void;
  refresh: () => Promise<void>;
  /** Результат перехода по ссылке из письма: подтверждение, восстановление пароля или ошибка */
  callback: AuthCallbackResult | null;
  clearCallback: () => void;
}
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [callback, setCallback] = useState<AuthCallbackResult | null>(null);

  const setProfile = useCallback((p: Profile | null) => {
    setProfileState(p);
    if (p) applyTheme(p.theme);
  }, []);

  const refresh = useCallback(async () => {
    try { setProfile(await api.auth.getSession()); } catch { setProfile(null); }
  }, [setProfile]);

  useEffect(() => {
    (async () => {
      const cb = pendingCallback;
      pendingCallback = null;
      if (cb) setCallback(await api.auth.handleCallback(cb));
      await refresh();
    })().finally(() => setLoading(false));
    const unsub = api.auth.onChange((p) => setProfile(p));

    const onLink: CallbackListener = async (cb) => { setCallback(await api.auth.handleCallback(cb)); await refresh(); };
    callbackListeners.add(onLink);

    // Android: ссылка kg.finplatform.app://auth?… из письма открывает приложение
    let removeUrl: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      const sub = CapApp.addListener('appUrlOpen', async ({ url }) => {
        const cb = parseAuthCallback(url);
        if (!cb) return;
        setCallback(await api.auth.handleCallback(cb));
        await refresh();
      });
      removeUrl = () => { void sub.then((s) => s.remove()); };
    }
    return () => { unsub(); removeUrl?.(); callbackListeners.delete(onLink); };
  }, [refresh, setProfile]);

  return (
    <AuthContext.Provider value={{ profile, loading, setProfile, refresh, callback, clearCallback: () => setCallback(null) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth вне AuthProvider');
  return ctx;
}
