import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { storage } from '../lib/storage';
import { ky, kyPatterns } from './ky';

/**
 * Простая локализация: ключ — русская строка, для кыргызского — словарь ky.ts.
 * Если перевода нет, показывается русский текст (так интерфейс никогда не ломается).
 */
export type Lang = 'ru' | 'ky';
export const LANGS: { value: Lang; label: string; short: string }[] = [
  { value: 'ru', label: 'Русский', short: 'RU' },
  { value: 'ky', label: 'Кыргызча', short: 'KG' },
];
const KEY = 'finplatform-lang';

let current: Lang = storage.get(KEY) === 'ky' ? 'ky' : 'ru';
document.documentElement.lang = current;

export function getLang(): Lang { return current; }
export function locale(): string { return current === 'ky' ? 'ky-KG' : 'ru-RU'; }
export function speechLocale(): string { return current === 'ky' ? 'ky-KG' : 'ru-RU'; }

export function tr(key: string, vars?: Record<string, string | number>): string {
  let s = key;
  if (current === 'ky') {
    const direct = ky[key];
    if (direct !== undefined) s = direct;
    else for (const [re, fn] of kyPatterns) { const m = key.match(re); if (m) { s = fn(m); break; } }
  }
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: current, setLang: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState<Lang>(current);
  const setLang = useCallback((l: Lang) => {
    current = l;
    storage.set(KEY, l);
    document.documentElement.lang = l;
    setState(l);
  }, []);
  // key={lang} перерисовывает всё приложение на новом языке
  return <Ctx.Provider value={{ lang, setLang }}><div key={lang} className="contents">{children}</div></Ctx.Provider>;
}
export const useLang = () => useContext(Ctx);
export const t = tr;
