import type { NextFunction, Request, Response } from 'express';
import { z, type ZodType } from 'zod';

/** Проверка входных данных: при ошибке — 400 с понятным сообщением. */
export const validate = (schema: ZodType, where: 'body' | 'query' = 'body') =>
  (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req[where]);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Некорректные данные' });
    if (where === 'body') req.body = parsed.data;
    else res.locals.query = parsed.data;
    next();
  };

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата в формате ГГГГ-ММ-ДД');
export const transactionSchema = z.object({
  categoryId: z.string().uuid('Некорректная категория'),
  type: z.enum(['income', 'expense'], { error: 'Тип: income или expense' }),
  amount: z.number({ error: 'Сумма должна быть числом' }).positive('Сумма должна быть больше 0').max(1_000_000_000),
  date: isoDate,
  comment: z.string().max(200).default(''),
});
export const periodSchema = z.object({ from: isoDate, to: isoDate }).refine((v) => v.from <= v.to, 'Дата начала позже даты окончания');
export const uuidParam = z.string().uuid();
