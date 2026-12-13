import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { mapAuthError } from '../lib/authErrors';
import type { AuthCallback } from '../lib/authCallback';
import type {
  AppNotification, AuditLog, Category, Profile, SystemSettings, Transaction, TransactionInput, UserStats,
} from '../models/types';
import { AppError, DEFAULT_SETTINGS, type AuthCallbackResult, type DataApi } from './api';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const toProfile = (r: Row): Profile => ({
  id: r.id, email: r.email, fullName: r.full_name ?? '', role: r.role, currency: r.currency,
  theme: r.theme, isBlocked: r.is_blocked, createdAt: r.created_at,
});
const toCategory = (r: Row): Category => ({ id: r.id, userId: r.user_id, name: r.name, type: r.type, color: r.color });
const toTx = (r: Row): Transaction => ({
  id: r.id, userId: r.user_id, categoryId: r.category_id, type: r.type, amount: Number(r.amount),
  date: r.date, comment: r.comment ?? '', createdAt: r.created_at,
});
const toNotification = (r: Row): AppNotification => ({ id: r.id, userId: r.user_id, title: r.title, body: r.body, isRead: r.is_read, createdAt: r.created_at });
const toLog = (r: Row): AuditLog => ({ id: r.id, actorId: r.actor_id, actorEmail: r.actor_email ?? '—', action: r.action, entity: r.entity, details: r.details ?? '', createdAt: r.created_at });
const txRow = (i: TransactionInput) => ({ category_id: i.categoryId, type: i.type, amount: i.amount, date: i.date, comment: i.comment.trim() });

/** Перевод ошибок Supabase на понятный пользователю язык (по коду ошибки, см. lib/authErrors.ts) */
function fail(error: { message?: string; code?: string } | null): never {
  const m = mapAuthError(error);
  throw new AppError(m.message, m.code);
}

/**
 * Адрес, на который Supabase вернёт пользователя из письма.
 * Он должен быть в списке Authentication → URL Configuration → Redirect URLs, иначе Supabase подставит Site URL.
 *  - Android-приложение: kg.finplatform.app://auth (открывает приложение, intent-filter в AndroidManifest.xml);
 *  - сайт: VITE_SITE_URL (адрес на Vercel) или текущий адрес страницы.
 */
function redirectUrl(flow: 'confirm' | 'recovery') {
  if (Capacitor.isNativePlatform()) return `kg.finplatform.app://auth?flow=${flow}`;
  const site = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '');
  const base = site ? `${site}/` : `${window.location.origin}${window.location.pathname}`;
  return `${base}?flow=${flow}`;
}

export function createSupabaseApi(url: string, anonKey: string): DataApi {
  const sb: SupabaseClient = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' } });
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;

  async function uidOrThrow() {
    const { data } = await sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new AppError('Сессия истекла. Войдите снова.');
    return id;
  }
  async function loadProfile(id: string): Promise<Profile | null> {
    const { data, error } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
    if (error) fail(error);
    return data ? toProfile(data) : null;
  }
  async function audit(action: string, entity: string, details = '') {
    await sb.from('audit_logs').insert({ action, entity, details });
  }
  async function callBackend(path: string, body: unknown) {
    if (!apiUrl) return;
    const { data } = await sb.auth.getSession();
    const res = await fetch(`${apiUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new AppError((await res.json().catch(() => ({}))).error ?? 'Ошибка сервера');
  }

  return {
    mode: 'supabase',
    auth: {
      async getSession() {
        const { data } = await sb.auth.getSession();
        if (!data.session) return null;
        const p = await loadProfile(data.session.user.id);
        if (p?.isBlocked) { await sb.auth.signOut(); return null; }
        return p;
      },
      onChange(cb) {
        const { data } = sb.auth.onAuthStateChange((_e, session) => {
          // откладываем запрос, чтобы не блокировать колбэк Supabase
          setTimeout(async () => cb(session ? await loadProfile(session.user.id) : null), 0);
        });
        return () => data.subscription.unsubscribe();
      },
      async signUp(email, password, fullName) {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: fullName.trim() }, emailRedirectTo: redirectUrl('confirm') },
        });
        if (error) fail(error);
        // Защита от перебора email: для уже зарегистрированного адреса Supabase не сообщает об ошибке,
        // а возвращает пользователя без identities. Сообщаем об этом нейтрально.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          throw new AppError('Если этот email уже зарегистрирован, войдите или восстановите пароль.', 'user_already_exists');
        }
        return { needsConfirm: !data.session };
      },
      async signIn(email, password) {
        const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) fail(error);
        let p: Profile | null;
        try { p = await loadProfile(data.user.id); } catch (e) { await sb.auth.signOut(); throw e; }
        if (!p) { await sb.auth.signOut(); throw new AppError('Профиль пользователя не найден. Администратору базы нужно выполнить database/setup.sql.', 'profile_missing'); }
        if (p.isBlocked) { await sb.auth.signOut(); throw new AppError('Аккаунт заблокирован администратором.', 'user_banned'); }
        await audit('Вход в систему', 'auth');
      },
      async signOut() { await audit('Выход из системы', 'auth'); await sb.auth.signOut(); },
      async requestReset(email) {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
          // после перехода по ссылке handleCallback вернёт kind 'recovery', и App.tsx откроет /reset-password
          redirectTo: redirectUrl('recovery'),
        });
        if (error) fail(error);
        return {};
      },
      async resetWithToken(_token, newPassword) {
        // Сессию восстановления создаёт handleCallback при переходе по ссылке из письма
        const { data } = await sb.auth.getSession();
        if (!data.session) throw new AppError('Ссылка для смены пароля устарела или уже использована. Запросите новую.', 'otp_expired');
        const { error } = await sb.auth.updateUser({ password: newPassword });
        if (error) fail(error);
        await audit('Сброс пароля', 'auth');
        await sb.auth.signOut(); // входим заново уже с новым паролем
      },
      async updatePassword(currentPassword, newPassword) {
        const { data } = await sb.auth.getSession();
        const email = data.session?.user.email;
        if (!email) throw new AppError('Сессия истекла. Войдите снова.');
        const check = await sb.auth.signInWithPassword({ email, password: currentPassword });
        if (check.error) throw new AppError('Текущий пароль указан неверно');
        const { error } = await sb.auth.updateUser({ password: newPassword });
        if (error) fail(error);
        await audit('Смена пароля', 'auth');
      },
      async resendConfirmation(email) {
        const { error } = await sb.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: redirectUrl('confirm') } });
        if (error) fail(error);
      },
      async handleCallback(cb: AuthCallback): Promise<AuthCallbackResult> {
        if (cb.errorCode) {
          const m = mapAuthError({ code: cb.errorCode, message: cb.errorDescription });
          return { kind: 'error', code: m.code, message: m.message };
        }
        try {
          if (cb.code) {
            // flowId передаём явно: адресная строка к этому моменту уже очищена
            const { error } = await sb.auth.exchangeCodeForSession(cb.code, cb.flowId ? { flowId: cb.flowId } : undefined);
            if (error) { const m = mapAuthError(error); return { kind: 'error', code: m.code, message: m.message }; }
          } else if (cb.accessToken && cb.refreshToken) {
            const { error } = await sb.auth.setSession({ access_token: cb.accessToken, refresh_token: cb.refreshToken });
            if (error) { const m = mapAuthError(error); return { kind: 'error', code: m.code, message: m.message }; }
          }
        } catch (e) {
          const m = mapAuthError(e as { message?: string }); return { kind: 'error', code: m.code, message: m.message };
        }
        if (cb.flow === 'recovery') return { kind: 'recovery' };
        await audit('Подтверждение email', 'auth');
        return { kind: 'confirmed' };
      },
      async hasSession() { const { data } = await sb.auth.getSession(); return !!data.session; },
    },
    profile: {
      async update(patch) {
        const id = await uidOrThrow();
        const row: Row = {};
        if (patch.fullName !== undefined) row.full_name = patch.fullName.trim();
        if (patch.currency !== undefined) row.currency = patch.currency;
        if (patch.theme !== undefined) row.theme = patch.theme;
        const { data, error } = await sb.from('profiles').update(row).eq('id', id).select().single();
        if (error) fail(error);
        return toProfile(data);
      },
    },
    categories: {
      async list() {
        const { data, error } = await sb.from('categories').select('*').order('name');
        if (error) fail(error);
        return data.map(toCategory);
      },
      async create(input) {
        const { data, error } = await sb.from('categories').insert({ ...input, name: input.name.trim() }).select().single();
        if (error) fail(error);
        return toCategory(data);
      },
      async remove(id) {
        const { count } = await sb.from('transactions').select('id', { count: 'exact', head: true }).eq('category_id', id);
        if (count) throw new AppError('В категории есть операции — сначала перенесите или удалите их');
        const { error } = await sb.from('categories').delete().eq('id', id);
        if (error) fail(error);
      },
    },
    transactions: {
      async list() {
        const id = await uidOrThrow();
        const { data, error } = await sb.from('transactions').select('*').eq('user_id', id)
          .order('date', { ascending: false }).order('created_at', { ascending: false });
        if (error) fail(error);
        return data.map(toTx);
      },
      async get(id) {
        const { data, error } = await sb.from('transactions').select('*').eq('id', id).maybeSingle();
        if (error) fail(error);
        return data ? toTx(data) : null;
      },
      async create(input) {
        const { data, error } = await sb.from('transactions').insert(txRow(input)).select().single();
        if (error) fail(error);
        return toTx(data);
      },
      async update(id, input) {
        const { data, error } = await sb.from('transactions').update(txRow(input)).eq('id', id).select().single();
        if (error) fail(error);
        return toTx(data);
      },
      async remove(id) {
        const { error } = await sb.from('transactions').delete().eq('id', id);
        if (error) fail(error);
      },
      subscribe(cb) {
        // Realtime: изменения с телефона сразу приходят на компьютер и наоборот
        const channel = sb.channel(`tx-${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => cb())
          .subscribe();
        return () => { void sb.removeChannel(channel); };
      },
    },
    notifications: {
      async list() {
        const id = await uidOrThrow();
        const { data, error } = await sb.from('notifications').select('*').eq('user_id', id).order('created_at', { ascending: false });
        if (error) fail(error);
        return data.map(toNotification);
      },
      async markRead(id) { const { error } = await sb.from('notifications').update({ is_read: true }).eq('id', id); if (error) fail(error); },
      async markAllRead() {
        const id = await uidOrThrow();
        const { error } = await sb.from('notifications').update({ is_read: true }).eq('user_id', id).eq('is_read', false);
        if (error) fail(error);
      },
      async remove(id) { const { error } = await sb.from('notifications').delete().eq('id', id); if (error) fail(error); },
    },
    admin: {
      async listUsers() {
        const [{ data: profiles, error }, { data: st, error: e2 }] = await Promise.all([
          sb.from('profiles').select('*').order('created_at', { ascending: false }),
          sb.rpc('admin_user_stats'),
        ]);
        if (error) fail(error);
        if (e2) fail(e2);
        const map = new Map<string, UserStats>((st as Row[]).map((r) => [r.user_id, { txCount: Number(r.tx_count), income: Number(r.income), expense: Number(r.expense) }]));
        return profiles.map((r) => ({ ...toProfile(r), ...(map.get(r.id) ?? { txCount: 0, income: 0, expense: 0 }) }));
      },
      async getUser(id) {
        const users = await this.listUsers();
        return users.find((u) => u.id === id) ?? null;
      },
      async userTransactions(id) {
        const { data, error } = await sb.from('transactions').select('*').eq('user_id', id).order('date', { ascending: false });
        if (error) fail(error);
        return data.map(toTx);
      },
      async setRole(id, role) {
        const me = await uidOrThrow();
        if (id === me && role !== 'admin') throw new AppError('Нельзя снять роль администратора с самого себя');
        const { error } = await sb.from('profiles').update({ role }).eq('id', id);
        if (error) fail(error);
      },
      async setBlocked(id, blocked) {
        const me = await uidOrThrow();
        if (id === me) throw new AppError('Нельзя заблокировать самого себя');
        const { error } = await sb.from('profiles').update({ is_blocked: blocked }).eq('id', id);
        if (error) fail(error);
        // Если подключён Express API — дополнительно блокируем вход на уровне Supabase Auth
        await callBackend(`/api/admin/users/${id}/${blocked ? 'block' : 'unblock'}`, {});
      },
      async listLogs() {
        const { data, error } = await sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(500);
        if (error) fail(error);
        return data.map(toLog);
      },
      async getSettings(): Promise<SystemSettings> {
        const { data } = await sb.from('settings').select('value').eq('key', 'system').maybeSingle();
        return { ...DEFAULT_SETTINGS, ...(data?.value ?? {}) };
      },
      async saveSettings(s) {
        const { error } = await sb.from('settings').upsert({ key: 'system', value: s });
        if (error) fail(error);
        await audit('Изменены настройки системы', 'settings');
      },
    },
  };
}
