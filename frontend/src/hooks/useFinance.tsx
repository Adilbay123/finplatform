import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Category, Transaction } from '../models/types';
import { api } from '../repositories';

/** Логика представления для финансовых экранов: загрузка, синхронизация, ошибки соединения. */
interface FinanceState {
  transactions: Transaction[];
  categories: Category[];
  categoryById: Map<string, Category>;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  openAdd: (edit?: Transaction | null, voice?: boolean) => void;
}
const FinanceContext = createContext<FinanceState | null>(null);

export function FinanceProvider({ children, onOpenAdd }: { children: ReactNode; onOpenAdd: (t?: Transaction | null, voice?: boolean) => void }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [t, c] = await Promise.all([api.transactions.list(), api.categories.list()]);
      setTransactions(t);
      setCategories(c);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить данные');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const unsub = api.transactions.subscribe(() => void reload());
    const onFocus = () => void reload();
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);
    return () => { unsub(); window.removeEventListener('focus', onFocus); window.removeEventListener('online', onFocus); };
  }, [reload]);

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  return (
    <FinanceContext.Provider value={{ transactions, categories, categoryById, loading, error, reload, openAdd: onOpenAdd }}>
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance вне FinanceProvider');
  return ctx;
}

export function totals(txs: Transaction[]) {
  const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  return { income, expense, balance: income - expense };
}
