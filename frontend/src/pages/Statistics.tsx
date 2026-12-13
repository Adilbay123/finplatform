import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownLeft, ArrowUpRight, BarChart3, CalendarDays, Download, FileText, Printer, Scale } from 'lucide-react';
import type { TxType } from '../models/types';
import { useAuth } from '../hooks/useAuth';
import { totals, useFinance } from '../hooks/useFinance';
import { useToast } from '../hooks/useToast';
import { PERIOD_LABELS, dateRu, money, periodStart, todayIso, type Period } from '../lib/format';
import { byCategory, compactMoney, dailySeries, monthlySeries, useChartColors } from '../lib/charts';
import { ChartTooltip } from './Dashboard';
import { Badge, Button, Card, EmptyState, Input, KpiCard, PageHeader, Select, Spinner, Tabs } from '../components/ui';
import { tr } from '../i18n';

function CategoryBars({ items, currency }: { items: ReturnType<typeof byCategory>; currency: string }) {
  if (!items.length) return <p className="py-8 text-center text-sm text-ink-muted">{tr('Нет данных за период')}</p>;
  const max = items[0].value;
  return (
    <ul className="space-y-3.5">
      {items.map((c) => (
        <li key={c.id}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 truncate text-ink"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}</span>
            <span className="num whitespace-nowrap text-ink-muted"><b className="font-semibold text-ink">{money(c.value, currency)}</b> · {Math.round(c.share * 100)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full transition-all" style={{ width: `${(c.value / max) * 100}%`, background: c.color }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function StatisticsPage() {
  const { profile } = useAuth();
  const { transactions, categoryById, loading } = useFinance();
  const colors = useChartColors();
  const cur = profile?.currency ?? 'KGS';
  const [period, setPeriod] = useState<Period>('month');

  const from = periodStart(period);
  const list = useMemo(() => transactions.filter((t) => !from || t.date >= from), [transactions, from]);
  const sum = totals(list);
  const days = from ? Math.max(1, Math.round((Date.now() - new Date(`${from}T00:00:00`).getTime()) / 864e5) + 1) : Math.max(1, new Set(list.map((t) => t.date)).size);
  const series = useMemo(() => {
    if (period === 'week' || period === 'month') return dailySeries(list, from!, todayIso());
    const months = period === 'quarter' ? 3 : period === 'year' ? new Date().getMonth() + 1 : 12;
    return monthlySeries(list, months);
  }, [list, period, from]);
  const expenseCats = useMemo(() => byCategory(list, categoryById, 'expense'), [list, categoryById]);
  const incomeCats = useMemo(() => byCategory(list, categoryById, 'income'), [list, categoryById]);

  if (loading) return <Spinner />;

  return (
    <>
      <PageHeader title={tr('Статистика')} subtitle={tr('Динамика и структура доходов и расходов')} />
      <div className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <Tabs value={period} onChange={setPeriod} items={(Object.keys(PERIOD_LABELS) as Period[]).map((p) => ({ value: p, label: tr(PERIOD_LABELS[p]) }))} />
      </div>
      {transactions.length === 0 ? (
        <Card><EmptyState icon={BarChart3} title={tr('Недостаточно данных')} text={tr('Добавьте операции, чтобы увидеть статистику и графики.')} /></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <KpiCard label={tr('Доходы')} value={money(sum.income, cur)} icon={ArrowDownLeft} tone="success" />
            <KpiCard label={tr('Расходы')} value={money(sum.expense, cur)} icon={ArrowUpRight} tone="danger" />
            <KpiCard label={tr('Итог периода')} value={money(sum.balance, cur, true)} icon={Scale} tone={sum.balance >= 0 ? 'brand' : 'danger'} />
            <KpiCard label={tr('Расход в день')} value={money(Math.round(sum.expense / days), cur)} icon={CalendarDays} tone="warning" note="в среднем" />
          </div>
          <Card className="mt-4" title={tr('Динамика')}>
            <div className="h-[260px] sm:h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="gi" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colors.income} stopOpacity={0.25} /><stop offset="100%" stopColor={colors.income} stopOpacity={0} /></linearGradient>
                    <linearGradient id="ge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colors.expense} stopOpacity={0.25} /><stop offset="100%" stopColor={colors.expense} stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={colors.grid} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: colors.text, fontSize: 12 }} minTickGap={16} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: colors.text, fontSize: 12 }} tickFormatter={compactMoney} width={76} />
                  <Tooltip content={<ChartTooltip currency={cur} />} />
                  <Area type="monotone" dataKey="income" name={tr('Доходы')} stroke={colors.income} strokeWidth={2} fill="url(#gi)" />
                  <Area type="monotone" dataKey="expense" name={tr('Расходы')} stroke={colors.expense} strokeWidth={2} fill="url(#ge)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card title={tr('Расходы по категориям')}><CategoryBars items={expenseCats} currency={cur} /></Card>
            <Card title={tr('Доходы по категориям')}><CategoryBars items={incomeCats} currency={cur} /></Card>
          </div>
        </>
      )}
    </>
  );
}

function csvCell(v: string | number) {
  const s = String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function ReportsPage() {
  const { profile } = useAuth();
  const { transactions, categoryById, loading } = useFinance();
  const toast = useToast();
  const cur = profile?.currency ?? 'KGS';
  const [from, setFrom] = useState(periodStart('month')!);
  const [to, setTo] = useState(todayIso());
  const [type, setType] = useState<'all' | TxType>('all');

  const list = useMemo(() => transactions.filter((t) => t.date >= from && t.date <= to && (type === 'all' || t.type === type)).sort((a, b) => a.date.localeCompare(b.date)), [transactions, from, to, type]);
  const sum = totals(list);
  const rows = useMemo(() => [...byCategory(list, categoryById, 'income').map((r) => ({ ...r, type: 'income' as const })), ...byCategory(list, categoryById, 'expense').map((r) => ({ ...r, type: 'expense' as const }))], [list, categoryById]);
  const invalid = from > to;

  function downloadCsv() {
    const lines = [
      [tr('Дата'), tr('Тип'), tr('Категория'), tr('Сумма'), tr('Валюта'), tr('Комментарий')].join(';'),
      ...list.map((t) => [t.date, t.type === 'income' ? tr('Доход') : tr('Расход'), categoryById.get(t.categoryId)?.name ?? '', t.amount.toString().replace('.', ','), cur, t.comment].map(csvCell).join(';')),
      '',
      [tr('Итого доходы'), '', '', sum.income.toString().replace('.', ','), cur, ''].join(';'),
      [tr('Итого расходы'), '', '', sum.expense.toString().replace('.', ','), cur, ''].join(';'),
    ];
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `otchet_${from}_${to}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Отчёт CSV сформирован');
  }

  if (loading) return <Spinner />;

  return (
    <>
      <PageHeader title={tr('Отчёты')} subtitle={tr('Сводка за выбранный период с выгрузкой в CSV (Excel) и печатью в PDF')}
        actions={<>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()} disabled={invalid || !list.length}>{tr('Печать / PDF')}</Button>
          <Button icon={Download} onClick={downloadCsv} disabled={invalid || !list.length}>{tr('Скачать CSV')}</Button>
        </>} />
      <Card className="mb-4 print:hidden">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input label={tr('С даты')} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} error={invalid ? tr('Дата начала позже даты окончания') : undefined} />
          <Input label={tr('По дату')} type="date" value={to} max={todayIso()} onChange={(e) => setTo(e.target.value)} />
          <Select label={tr('Тип операций')} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="all">{tr('Доходы и расходы')}</option><option value="income">{tr('Только доходы')}</option><option value="expense">{tr('Только расходы')}</option>
          </Select>
        </div>
      </Card>
      <div id="report">
        <Card>
          <div className="mb-5 flex flex-col justify-between gap-2 border-b border-line pb-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-lg font-semibold">{tr('Финансовый отчёт')}</h2>
              <p className="text-sm text-ink-muted">{dateRu(from)} — {dateRu(to)} · {profile?.fullName || profile?.email}</p>
            </div>
            <Badge tone="brand">{tr('Операций: {n}', { n: list.length })}</Badge>
          </div>
          {!list.length ? <EmptyState icon={FileText} title={tr('Нет операций за период')} text={tr('Выберите другой период или тип операций.')} /> : (
            <>
              <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[[tr('Доходы'), sum.income, 'text-success'], [tr('Расходы'), sum.expense, 'text-danger'], [tr('Итог'), sum.balance, sum.balance >= 0 ? 'text-ink' : 'text-danger']].map(([l, v, c]) => (
                  <div key={l as string} className="rounded-md bg-subtle p-4"><div className="text-sm text-ink-muted">{l}</div><div className={`num mt-1 text-xl font-semibold ${c}`}>{money(v as number, cur, l === tr('Итог'))}</div></div>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted"><th className="py-2.5 font-medium">{tr('Категория')}</th><th className="py-2.5 font-medium">{tr('Тип')}</th><th className="py-2.5 text-right font-medium">{tr('Сумма')}</th><th className="py-2.5 text-right font-medium">{tr('Доля')}</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((r) => (
                      <tr key={`${r.type}-${r.id}`}>
                        <td className="py-2.5"><span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />{r.name}</span></td>
                        <td className="py-2.5">{r.type === 'income' ? <Badge tone="success">{tr('Доход')}</Badge> : <Badge tone="danger">{tr('Расход')}</Badge>}</td>
                        <td className="num py-2.5 text-right font-medium">{money(r.value, cur)}</td>
                        <td className="num py-2.5 text-right text-ink-muted">{Math.round(r.share * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
