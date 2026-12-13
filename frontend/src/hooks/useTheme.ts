import type { Theme } from '../models/types';
import { storage } from '../lib/storage';

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  storage.set('finplatform-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0A1410' : '#059669');
}

export function initialTheme(): Theme {
  const saved = storage.get('finplatform-theme');
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
