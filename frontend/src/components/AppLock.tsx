import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Fingerprint, LogOut } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { api } from '../repositories';
import { isLockEnabled, verifyWithPhoneLock } from '../lib/appLock';
import { tr } from '../i18n';
import { Button } from './ui';

const RELOCK_AFTER_MS = 30_000; // повторная проверка, если приложение было свёрнуто дольше 30 секунд

/** Экран блокировки поверх приложения: открывается отпечатком/лицом/PIN-кодом телефона. */
export function AppLock({ children }: { children: ReactNode }) {
  const { profile, setProfile } = useAuth();
  const [locked, setLocked] = useState(() => isLockEnabled());
  const [busy, setBusy] = useState(false);
  const hiddenAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    setBusy(true);
    if (await verifyWithPhoneLock()) setLocked(false);
    setBusy(false);
  }, []);

  useEffect(() => { if (locked && profile) void unlock(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isLockEnabled()) return;
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) { hiddenAt.current = Date.now(); return; }
      if (hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_AFTER_MS) { setLocked(true); void unlock(); }
      hiddenAt.current = null;
    });
    return () => { void sub.then((s) => s.remove()); };
  }, [unlock]);

  if (!profile || !locked) return <>{children}</>;
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-app px-6 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-2xl font-bold text-ink-on-brand">₽</div>
      <h1 className="text-xl font-semibold">{tr('ФинПлатформа заблокирована')}</h1>
      <p className="mt-2 max-w-xs text-sm text-ink-muted">{tr('Разблокируйте отпечатком пальца, лицом или PIN-кодом телефона')}</p>
      <Button size="lg" icon={Fingerprint} className="mt-8 w-full max-w-xs" loading={busy} onClick={unlock}>{tr('Открыть приложение')}</Button>
      <button className="mt-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        onClick={async () => { await api.auth.signOut(); setProfile(null); setLocked(false); }}>
        <LogOut className="h-4 w-4" />{tr('Выйти и войти по паролю')}
      </button>
    </div>
  );
}
