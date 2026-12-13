import { useEffect, useMemo, useState } from 'react';
import { api } from '../repositories';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Megaphone, Plus, ReceiptText, Wallet, Activity } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { totals, useFinance } from '../hooks/useFinance';
import { money, monthName as monthLabel, periodStart } from '../lib/format';
import { byCategory, compactMoney, monthlySeries, useChartColors } from '../lib/charts';
import { TransactionRow } from '../components/TransactionRow';
import { Button, Card, EmptyState, ErrorBanner, KpiCard, PageHeader, Spinner } from '../components/ui';
import { tr } from '../i18n';

export function ChartTooltip({ active, payload, label, currency }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; currency: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-modal">
      {label && <div className="mb-1 font-medium text-ink">{label}</div>}
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-ink-muted"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}: <span className="num font-medium text-ink">{money(p.value, currency)}</span></div>
      ))}
    </div>
  );
}

export function Dashboard() {
  const { profile } = useAuth();
  const { transactions, categoryById, loading, error, reload, openAdd } = useFinance();
  const colors = useChartColors();
  const cur = profile?.currency ?? 'KGS';

  const monthStart = periodStart('month')!;
  const month = useMemo(() => transactions.filter((t) => t.date >= monthStart), [transactions, monthStart]);
  const all = totals(transactions);
  const m = totals(month);
  const series = useMemo(() => monthlySeries(transactions, 6), [transactions]);
  const cats = useMemo(() => byCategory(month, categoryById, 'expense'), [month, categoryById]);
  const monthName = monthLabel(new Date().getMonth());
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => { api.admin.getSettings().then((s) => setAnnouncement(s.maintenanceMessage)).catch(() => {}); }, []);

  if (loading) return <Spinner />;

  return (
    <>
      <PageHeader title={tr('Главная')} subtitle={tr('Сводка за {month} и общий баланс', { month: monthName })}
        actions={<Button icon={Plus} onClick={() => openAdd()} className="hidden md:inline-flex">{tr('Добавить операцию')}</Button>} />
      {error && <div className="mb-4"><ErrorBanner text={error} onRetry={reload} /></div>}
      {announcement && <div className="mb-4 flex items-start gap-3 rounded-lg border border-brand/20 bg-brand-subtle p-4 text-sm text-ink"><Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-brand-text" />{announcement}</div>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard label={tr('Баланс')} value={money(all.balance, cur)} icon={Wallet} tone="brand" note="за всё время" />
        <KpiCard label={tr('Доходы')} value={money(m.income, cur)} icon={ArrowDownLeft} tone="success" note="текущий месяц" />
        <KpiCard label={tr('Расходы')} value={money(m.expense, cur)} icon={ArrowUpRight} tone="danger" note="текущий месяц" />
        <KpiCard label={tr('Операций')} value={String(month.length)} icon={Activity} tone="warning" note="текущий месяц" />
      </div>

      {transactions.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={ReceiptText} title={tr('Пока нет операций')} text={tr('Добавьте первый доход или расход — здесь появятся баланс, графики и последние операции.')}
            action={<Button icon={Plus} onClick={() => openAdd()}>{tr('Добавить операцию')}</Button>} />
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Card title={tr('Доходы и расходы за 6 месяцев')} action={<Link to="/statistics" className="text-sm font-medium text-brand-text hover:underline">{tr('Подробнее')}</Link>}>
              <div className="h-[240px] sm:h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series} barGap={4} margin={{ left: 0, right: 4, top: 8 }}>
                    <CartesianGrid vertical={false} stroke={colors.grid} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: colors.text, fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: colors.text, fontSize: 12 }} tickFormatter={compactMoney} width={76} />
                    <Tooltip cursor={{ fill: colors.grid, opacity: 0.4 }} content={<ChartTooltip currency={cur} />} />
                    <Bar dataKey="income" name={tr('Доходы')} fill={colors.income} radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="expense" name={tr('Расходы')} fill={colors.expense} radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card title={tr('Расходы по категориям')}>
              {cats.length === 0 ? <p className="py-10 text-center text-sm text-ink-muted">{tr('В этом месяце расходов нет')}</p> : (
                <div className="flex flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
                  <div className="h-[160px] w-[160px] shrink-0">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={cats} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={2} stroke={colors.surface} strokeWidth={2} animationDuration={500}>
                          {cats.map((c) => <Cell key={c.id} fill={c.color} />)}
                        </Pie>
                        <Tooltip content={<ChartTooltip currency={cur} />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="w-full space-y-2.5">
                    {cats.slice(0, 5).map((c) => (
                      <li key={c.id} className="flex items-center gap-2 text-sm">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                        <span className="flex-1 truncate text-ink">{c.name}</span>
                        <span className="num text-ink-muted">{Math.round(c.share * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>

          <Card className="mt-4" title={tr('Последние операции')} action={<Link to="/transactions" className="inline-flex items-center text-sm font-medium text-brand-text hover:underline">{tr('Все операции')}<ChevronRight className="h-4 w-4" /></Link>}>
            <div className="-mx-2 divide-y divide-line sm:-mx-3">
              {transactions.slice(0, 6).map((t) => <TransactionRow key={t.id} t={t} category={categoryById.get(t.categoryId)} currency={cur} />)}
            </div>
          </Card>
        </>
      )}
    </>
  );
}
