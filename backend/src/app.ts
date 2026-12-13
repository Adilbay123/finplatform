import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { configured } from './lib/supabase.js';
import { transactionsRouter } from './routes/transactions.js';
import { adminRouter } from './routes/admin.js';

export const app = express();
const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim());

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: (origin, cb) => cb(null, !origin || origins.includes(origin)), allowedHeaders: ['Authorization', 'Content-Type'] }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Слишком много запросов, повторите через минуту' } }));

app.get('/api/health', (_req, res) => res.json({ ok: true, supabase: configured ? 'configured' : 'not configured', time: new Date().toISOString() }));
app.use('/api/transactions', transactionsRouter);
app.use('/api/admin', adminRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Маршрут не найден' }));

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});
