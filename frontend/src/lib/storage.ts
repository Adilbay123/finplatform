// Безопасная обёртка над localStorage: в некоторых средах он недоступен или бросает исключения.
const memory = new Map<string, string>();
export const storage = {
  get(key: string): string | null {
    try { return window.localStorage.getItem(key); } catch { return memory.get(key) ?? null; }
  },
  set(key: string, value: string) {
    try { window.localStorage.setItem(key, value); } catch { memory.set(key, value); }
  },
  remove(key: string) {
    try { window.localStorage.removeItem(key); } catch { memory.delete(key); }
  },
};
