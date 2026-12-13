import type { NextFunction, Request, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminClient, configured, userClient } from '../lib/supabase.js';

export interface AuthedRequest extends Request {
  user?: { id: string; email: string; role: 'user' | 'admin' };
  db?: SupabaseClient;
}

/** Проверяет JWT Supabase из заголовка Authorization и загружает профиль. */
export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!configured || !adminClient) return res.status(503).json({ error: 'Сервер не настроен: заполните .env (SUPABASE_*)' });
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Требуется вход в систему' });

  const { data, error } = await adminClient.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Сессия недействительна или истекла' });

  const { data: profile } = await adminClient.from('profiles').select('role, is_blocked, email').eq('id', data.user.id).single();
  if (!profile) return res.status(401).json({ error: 'Профиль не найден' });
  if (profile.is_blocked) return res.status(403).json({ error: 'Аккаунт заблокирован администратором' });

  req.user = { id: data.user.id, email: profile.email, role: profile.role };
  req.db = userClient(token);
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Недостаточно прав' });
  next();
}
