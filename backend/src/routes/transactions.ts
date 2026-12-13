import { Router, type Response } from 'express';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { periodSchema, transactionSchema, uuidParam, validate } from '../lib/validate.js';

export const transactionsRouter = Router();
transactionsRouter.use(requireAuth);

const toRow = (b: { categoryId: string; type: string; amount: number; date: string; comment: string }) =>
  ({ category_id: b.categoryId, type: b.type, amount: b.amount, date: b.date, comment: b.comment.trim() });

const badId = (res: Response, id: string) => (!uuidParam.safeParse(id).success ? (res.status(400).json({ error: 'Некорректный id' }), true) : false);

// GET /api/transactions — свои операции (RLS не даст увидеть чужие)
transactionsRouter.get('/', async (req: AuthedRequest, res) => {
  const { data, error } = await req.db!.from('transactions').select('*').order('date', { ascending: false });
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

transactionsRouter.post('/', validate(transactionSchema), async (req: AuthedRequest, res) => {
  const { data, error } = await req.db!.from('transactions').insert(toRow(req.body)).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

transactionsRouter.put('/:id', validate(transactionSchema), async (req: AuthedRequest, res) => {
  const id = String(req.params.id);
  if (badId(res, id)) return;
  const { data, error } = await req.db!.from('transactions').update(toRow(req.body)).eq('id', id).select().maybeSingle();
  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.status(404).json({ error: 'Операция не найдена' });
  res.json(data);
});

transactionsRouter.delete('/:id', async (req: AuthedRequest, res) => {
  const id = String(req.params.id);
  if (badId(res, id)) return;
  const { data, error } = await req.db!.from('transactions').delete().eq('id', id).select('id');
  if (error) return res.status(400).json({ error: error.message });
  if (!data?.length) return res.status(404).json({ error: 'Операция не найдена' });
  res.status(204).end();
});

// GET /api/transactions/report?from=YYYY-MM-DD&to=YYYY-MM-DD — сводка по категориям
transactionsRouter.get('/report', validate(periodSchema, 'query'), async (req: AuthedRequest, res) => {
  const { from, to } = res.locals.query as { from: string; to: string };
  const { data, error } = await req.db!.from('transactions').select('type, amount, categories(name)').gte('date', from).lte('date', to);
  if (error) return res.status(400).json({ error: error.message });
  const byCat = new Map<string, { category: string; type: string; total: number }>();
  let income = 0, expense = 0;
  for (const t of data as unknown as { type: string; amount: number; categories: { name: string } | null }[]) {
    const amount = Number(t.amount);
    if (t.type === 'income') income += amount; else expense += amount;
    const key = `${t.type}:${t.categories?.name ?? '—'}`;
    const row = byCat.get(key) ?? { category: t.categories?.name ?? '—', type: t.type, total: 0 };
    row.total += amount;
    byCat.set(key, row);
  }
  res.json({ from, to, income, expense, balance: income - expense, count: data.length, categories: [...byCat.values()].sort((a, b) => b.total - a.total) });
});
