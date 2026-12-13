import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import type { Category, Transaction } from '../models/types';
import { tr } from '../i18n';
import { monthName } from './format';

const read = (name: string) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(' ').join(',')})`;

/** Цвета графиков из токенов дизайн-системы; пересчитываются при смене темы. */
export function useChartColors() {
  const { profile } = useAuth();
  const [c, setC] = useState(() => calc());
  useEffect(() => { setC(calc()); }, [profile?.theme]);
  return c;
}
function calc() {
  return {
    income: read('--color-status-success'), expense: read('--color-status-danger'), brand: read('--color-chart-1'),
    grid: read('--color-border-default'), text: read('--color-text-secondary'), surface: read('--color-bg-surface'), ink: read('--color-text-primary'),
  };
}

const monthShort = (m: number) => monthName(m, true);

export function monthlySeries(txs: Transaction[], months = 6) {
  const now = new Date();
  const rows = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: monthShort(d.getMonth()), income: 0, expense: 0 };
  });
  const map = new Map(rows.map((r) => [r.key, r]));
  for (const t of txs) {
    const r = map.get(t.date.slice(0, 7));
    if (r) r[t.type] += t.amount;
  }
  return rows;
}

export function dailySeries(txs: Transaction[], from: string, to: string) {
  const rows: { key: string; label: string; income: number; expense: number }[] = [];
  const d = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  while (d <= end && rows.length < 400) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    rows.push({ key, label: `${d.getDate()} ${monthShort(d.getMonth())}`, income: 0, expense: 0 });
    d.setDate(d.getDate() + 1);
  }
  const map = new Map(rows.map((r) => [r.key, r]));
  for (const t of txs) { const r = map.get(t.date); if (r) r[t.type] += t.amount; }
  return rows;
}

export function byCategory(txs: Transaction[], cats: Map<string, Category>, type: 'income' | 'expense') {
  const m = new Map<string, number>();
  for (const t of txs) if (t.type === type) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amount);
  const total = [...m.values()].reduce((s, v) => s + v, 0);
  return [...m.entries()]
    .map(([id, value]) => ({ id, name: tr(cats.get(id)?.name ?? 'Без категории'), color: cats.get(id)?.color ?? '#94A3B8', value, share: total ? value / total : 0 }))
    .sort((a, b) => b.value - a.value);
}

export function compactMoney(v: number) {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.0', '')} ${tr('млн')}`;
  if (Math.abs(v) >= 1000) return `${Math.round(v / 1000)} ${tr('тыс')}`;
  return String(Math.round(v));
}
