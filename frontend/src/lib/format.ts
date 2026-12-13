import { getLang } from '../i18n';

// Кыргызские даты форматируем сами: в части браузеров и WebView нет данных локали ky.
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
export const monthName = (m: number, short = false) => {
  if (getLang() === 'ky') return short ? KY_MONTHS[m].slice(0, 3) : KY_MONTHS[m];
  return new Date(2026, m, 1).toLocaleDateString('ru-RU', { month: short ? 'short' : 'long' }).replace('.', '');
};
function kyDate(d: Date, o: Intl.DateTimeFormatOptions) {
  const parts: string[] = [];
  const mon = o.month ? monthName(d.getMonth(), o.month === 'short') : '';
  if (o.day) parts.push(`${d.getDate()}-${mon}`); else if (mon) parts.push(mon);
  if (o.year) parts.push(`${d.getFullYear()}-ж.`);
  return parts.join(' ');
}

export const CURRENCIES: Record<string, string> = { KGS: 'сом', RUB: '₽', USD: '$', EUR: '€', KZT: '₸' };

export function money(value: number, currency = 'KGS', signed = false): string {
  const sign = signed ? (value > 0 ? '+' : value < 0 ? '−' : '') : value < 0 ? '−' : '';
  const n = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Math.abs(value));
  return `${sign}${n} ${CURRENCIES[currency] ?? currency}`;
}

export function dateRu(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) {
  const d = iso.length === 10 ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return getLang() === 'ky' ? kyDate(d, opts) : d.toLocaleDateString('ru-RU', opts);
}

export function dateTimeRu(iso: string) {
  const d = new Date(iso);
  if (getLang() === 'ky') return `${kyDate(d, { day: 'numeric', month: 'short' })}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function uid() {
  return crypto.randomUUID();
}

export type Period = 'week' | 'month' | 'quarter' | 'year' | 'all';
export const PERIOD_LABELS: Record<Period, string> = { week: '7 дней', month: 'Месяц', quarter: '3 месяца', year: 'Год', all: 'Всё время' };

export function periodStart(p: Period): string | null {
  if (p === 'all') return null;
  const d = new Date();
  if (p === 'week') d.setDate(d.getDate() - 6);
  if (p === 'month') d.setDate(1);
  if (p === 'quarter') { d.setMonth(d.getMonth() - 2); d.setDate(1); }
  if (p === 'year') { d.setMonth(0); d.setDate(1); }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
