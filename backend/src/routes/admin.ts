import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { requireAdmin, requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { uuidParam } from '../lib/validate.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

// GET /api/admin/users — пользователи со сводной статистикой
adminRouter.get('/users', async (req: AuthedRequest, res) => {
  const [{ data: profiles, error }, { data: stats, error: e2 }] = await Promise.all([
    req.db!.from('profiles').select('*').order('created_at', { ascending: false }),
    req.db!.rpc('admin_user_stats'),
  ]);
  if (error || e2) return res.status(400).json({ error: (error ?? e2)!.message });
  const map = new Map((stats as { user_id: string }[]).map((s) => [s.user_id, s]));
  res.json(profiles.map((p) => ({ ...p, stats: map.get(p.id) ?? null })));
});

// POST /api/admin/users/:id/block | /unblock — блокировка в профиле и в Supabase Auth
for (const action of ['block', 'unblock'] as const) {
  adminRouter.post(`/users/:id/${action}`, async (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    if (!uuidParam.safeParse(id).success) return res.status(400).json({ error: 'Некорректный id' });
    if (id === req.user!.id) return res.status(400).json({ error: 'Нельзя заблокировать самого себя' });
    const blocked = action === 'block';
    const { error } = await adminClient!.from('profiles').update({ is_blocked: blocked }).eq('id', id);
    if (error) return res.status(400).json({ error: error.message });
    const { error: authErr } = await adminClient!.auth.admin.updateUserById(id, { ban_duration: blocked ? '876000h' : 'none' });
    if (authErr) return res.status(400).json({ error: authErr.message });
    await adminClient!.from('audit_logs').insert({
      actor_id: req.user!.id, actor_email: req.user!.email, entity: 'profiles',
      action: blocked ? 'Блокировка в Auth (API)' : 'Разблокировка в Auth (API)', details: id,
    });
    res.json({ ok: true, blocked });
  });
}

// GET /api/admin/logs — журнал действий
adminRouter.get('/logs', async (req: AuthedRequest, res) => {
  const { data, error } = await req.db!.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(500);
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});
