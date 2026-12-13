import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import type { Category, Transaction } from '../models/types';
import { dateRu, money } from '../lib/format';
import { cx } from './ui';
import { tr } from '../i18n';

export function CategoryDot({ category }: { category?: Category }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: category?.color ?? '#94A3B8' }} />;
}

/** Строка операции: на телефоне — карточка, на компьютере — строка списка. */
export function TransactionRow({ t, category, currency }: { t: Transaction; category?: Category; currency: string }) {
  const income = t.type === 'income';
  return (
    <Link to={`/transactions/${t.id}`} className="flex items-center gap-3 rounded-md px-2 py-3 transition hover:bg-subtle sm:px-3">
      <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', income ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger')}>
        {income ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 truncate text-sm font-medium text-ink"><CategoryDot category={category} />{tr(category?.name ?? 'Без категории')}</div>
        <div className="truncate text-xs text-ink-muted">{dateRu(t.date, { day: 'numeric', month: 'short', year: 'numeric' })}{t.comment && ` · ${t.comment}`}</div>
      </div>
      <div className={cx('num whitespace-nowrap text-sm font-semibold', income ? 'text-success' : 'text-ink')}>{money(income ? t.amount : -t.amount, currency, true)}</div>
    </Link>
  );
}
