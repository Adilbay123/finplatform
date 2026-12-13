import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowDownLeft, ArrowUpRight, Pencil, Plus, ReceiptText, Search, SearchX, Trash2, X } from 'lucide-react';
import type { Transaction, TxType } from '../models/types';
import { api } from '../repositories';
import { useAuth } from '../hooks/useAuth';
import { totals, useFinance } from '../hooks/useFinance';
import { useToast } from '../hooks/useToast';
import { PERIOD_LABELS, dateRu, dateTimeRu, money, periodStart, type Period } from '../lib/format';
import { CategoryDot, TransactionRow } from '../components/TransactionRow';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorBanner, IconButton, PageHeader, Select, Spinner, cx } from '../components/ui';
import { tr } from '../i18n';

type Sort = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

export function TransactionsPage() {
  const { profile } = useAuth();
  const { transactions, categories, categoryById, loading, error, reload, openAdd } = useFinance();
  const toast = useToast();
  const cur = profile?.currency ?? 'KGS';
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | TxType>('all');
  const [cat, setCat] = useState('all');
  const [period, setPeriod] = useState<Period>('all');
  const [sort, setSort] = useState<Sort>('date-desc');
  const [limit, setLimit] = useState(30);
  const [toDelete, setToDelete] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const from = periodStart(period);
    const query = q.trim().toLowerCase();
    const list = transactions.filter((t) => {
      if (type !== 'all' && t.type !== type) return false;
      if (cat !== 'all' && t.categoryId !== cat) return false;
      if (from && t.date < from) return false;
      if (query) {
        const hay = `${t.comment} ${categoryById.get(t.categoryId)?.name ?? ''} ${t.amount}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
    const [key, dir] = sort.split('-') as ['date' | 'amount', 'asc' | 'desc'];
    const k = dir === 'asc' ? 1 : -1;
    return list.sort((a, b) => (key === 'date' ? a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) : a.amount - b.amount) * k);
  }, [transactions, q, type, cat, period, sort, categoryById]);

  const sum = totals(filtered);
  const hasFilters = q || type !== 'all' || cat !== 'all' || period !== 'all';
  const reset = () => { setQ(''); setType('all'); setCat('all'); setPeriod('all'); };

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try { await api.transactions.remove(toDelete.id); toast('Операция удалена'); setToDelete(null); await reload(); }
    catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); }
    finally { setDeleting(false); }
  }

  if (loading) return <Spinner />;

  return (
    <>
      <PageHeader title={tr('Операции')} subtitle={tr('История доходов и расходов: поиск, фильтры и сортировка')}
        actions={<Button icon={Plus} onClick={() => openAdd()}>{tr('Добавить')}</Button>} />
      {error && <div className="mb-4"><ErrorBanner text={error} onRetry={reload} /></div>}

      <Card className="mb-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1.6fr_repeat(4,1fr)]">
          <div className="relative md:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input className="field pl-9" placeholder={tr('Поиск по комментарию, категории, сумме')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={tr('Поиск')} />
          </div>
          <Select aria-label={tr('Тип')} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="all">{tr('Все типы')}</option><option value="income">{tr('Доходы')}</option><option value="expense">{tr('Расходы')}</option>
          </Select>
          <Select aria-label={tr('Категория')} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">{tr('Все категории')}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{tr(c.name)}</option>)}
          </Select>
          <Select aria-label={tr('Период')} value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
            {Object.entries(PERIOD_LABELS).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
          </Select>
          <Select aria-label={tr('Сортировка')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="date-desc">{tr('Сначала новые')}</option><option value="date-asc">{tr('Сначала старые')}</option>
            <option value="amount-desc">{tr('Сумма: по убыванию')}</option><option value="amount-asc">{tr('Сумма: по возрастанию')}</option>
          </Select>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span className="text-ink-muted">{tr('Найдено:')} <b className="text-ink">{filtered.length}</b></span>
          <span className="text-ink-muted">{tr('Доходы:')} <b className="num text-success">{money(sum.income, cur)}</b></span>
          <span className="text-ink-muted">{tr('Расходы:')} <b className="num text-danger">{money(sum.expense, cur)}</b></span>
          {hasFilters && <button onClick={reset} className="inline-flex items-center gap-1 font-medium text-brand-text hover:underline"><X className="h-4 w-4" />{tr('Сбросить фильтры')}</button>}
        </div>
      </Card>

      <Card className="p-0 sm:p-0">
        {transactions.length === 0 ? (
          <EmptyState icon={ReceiptText} title={tr('Операций пока нет')} text={tr('Добавьте первую операцию — она появится в этом списке.')} action={<Button icon={Plus} onClick={() => openAdd()}>{tr('Добавить операцию')}</Button>} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={SearchX} title={tr('Ничего не найдено')} text={tr('Измените условия поиска или сбросьте фильтры.')} action={<Button variant="secondary" onClick={reset}>{tr('Сбросить фильтры')}</Button>} />
        ) : (
          <>
            {/* Телефон: карточки */}
            <div className="divide-y divide-line px-2 md:hidden">
              {filtered.slice(0, limit).map((t) => <TransactionRow key={t.id} t={t} category={categoryById.get(t.categoryId)} currency={cur} />)}
            </div>
            {/* Планшет и компьютер: таблица */}
            <div className="hidden overflow-x-auto md:block"><table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="py-3 pl-4 pr-3 font-medium lg:px-5">{tr('Дата')}</th><th className="px-3 py-3 font-medium">{tr('Категория')}</th>
                  <th className="hidden px-3 py-3 font-medium lg:table-cell">{tr('Комментарий')}</th><th className="px-3 py-3 font-medium">{tr('Тип')}</th>
                  <th className="px-3 py-3 text-right font-medium">{tr('Сумма')}</th><th className="w-20 px-3 py-3 lg:px-5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.slice(0, limit).map((t) => {
                  const c = categoryById.get(t.categoryId);
                  return (
                    <tr key={t.id} className="group transition hover:bg-subtle/60">
                      <td className="whitespace-nowrap py-3 pl-4 pr-3 text-ink-muted lg:px-5">{dateRu(t.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td className="px-3 py-3"><Link to={`/transactions/${t.id}`} className="flex items-center gap-2 font-medium text-ink hover:text-brand-text"><CategoryDot category={c} />{tr(c?.name ?? 'Без категории')}</Link></td>
                      <td className="hidden max-w-[260px] truncate px-3 py-3 text-ink-muted lg:table-cell">{t.comment || '—'}</td>
                      <td className="px-3 py-3">{t.type === 'income' ? <Badge tone="success">{tr('Доход')}</Badge> : <Badge tone="danger">{tr('Расход')}</Badge>}</td>
                      <td className={cx('num whitespace-nowrap px-3 py-3 text-right font-semibold', t.type === 'income' ? 'text-success' : 'text-ink')}>{money(t.type === 'income' ? t.amount : -t.amount, cur, true)}</td>
                      <td className="px-3 py-2 lg:px-5">
                        <div className="flex justify-end gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
                          <IconButton icon={Pencil} label={tr('Редактировать')} className="h-8 w-8" onClick={() => openAdd(t)} />
                          <IconButton icon={Trash2} label={tr('Удалить')} className="h-8 w-8 hover:text-danger" onClick={() => setToDelete(t)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
            {filtered.length > limit && (
              <div className="border-t border-line p-4 text-center"><Button variant="secondary" onClick={() => setLimit((l) => l + 30)}>{tr('Показать ещё ({n})', { n: filtered.length - limit })}</Button></div>
            )}
          </>
        )}
      </Card>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={confirmDelete} loading={deleting}
        title={tr('Удалить операцию?')} text={toDelete ? tr('Операция на {sum} будет удалена без возможности восстановления.', { sum: money(toDelete.amount, cur) }) : ''} />
    </>
  );
}

export function TransactionDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { profile } = useAuth();
  const { transactions, categoryById, loading, reload, openAdd } = useFinance();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cur = profile?.currency ?? 'KGS';
  const t = transactions.find((x) => x.id === id);

  if (loading) return <Spinner />;
  if (!t) return (
    <Card><EmptyState icon={SearchX} title={tr('Операция не найдена')} text={tr('Возможно, она была удалена на другом устройстве.')} action={<Button variant="secondary" onClick={() => navigate('/transactions')}>{tr('К списку операций')}</Button>} /></Card>
  );
  const c = categoryById.get(t.categoryId);
  const income = t.type === 'income';

  async function remove() {
    setDeleting(true);
    try { await api.transactions.remove(t!.id); toast('Операция удалена'); await reload(); navigate('/transactions'); }
    catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); setDeleting(false); }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />{tr('Назад')}</button>
      <Card>
        <div className="flex flex-col items-center border-b border-line pb-6 text-center">
          <span className={cx('mb-3 flex h-14 w-14 items-center justify-center rounded-full', income ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger')}>
            {income ? <ArrowDownLeft className="h-7 w-7" /> : <ArrowUpRight className="h-7 w-7" />}
          </span>
          <div className={cx('num text-3xl font-bold tracking-tight', income ? 'text-success' : 'text-ink')}>{money(income ? t.amount : -t.amount, cur, true)}</div>
          <div className="mt-2">{income ? <Badge tone="success">{tr('Доход')}</Badge> : <Badge tone="danger">{tr('Расход')}</Badge>}</div>
        </div>
        <dl className="divide-y divide-line text-sm">
          {[
            [tr('Категория'), <span className="inline-flex items-center gap-2"><CategoryDot category={c} />{tr(c?.name ?? 'Без категории')}</span>],
            [tr('Дата'), dateRu(t.date)],
            [tr('Комментарий'), t.comment || '—'],
            [tr('Создана'), dateTimeRu(t.createdAt)],
          ].map(([k, v]) => (
            <div key={k as string} className="flex justify-between gap-4 py-3.5"><dt className="text-ink-muted">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" icon={Trash2} className="text-danger" onClick={() => setConfirm(true)}>{tr('Удалить')}</Button>
          <Button icon={Pencil} onClick={() => openAdd(t)}>{tr('Редактировать')}</Button>
        </div>
      </Card>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={deleting} title={tr('Удалить операцию?')} text={tr('Операция будет удалена без возможности восстановления.')} />
    </div>
  );
}
