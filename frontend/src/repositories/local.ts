import type {
  AppNotification, AuditLog, Category, Profile, Role, SystemSettings, Transaction, TransactionInput, UserStats,
} from '../models/types';
import { storage } from '../lib/storage';
import { uid } from '../lib/format';
import { AppError, DEFAULT_CATEGORIES, DEFAULT_SETTINGS, type DataApi } from './api';

/**
 * Локальный источник данных: используется, когда ключи Supabase не заданы.
 * Данные хранятся в браузере этого устройства, пароли — только в виде соли и SHA-256-хеша.
 * Первый зарегистрированный пользователь получает роль администратора.
 */
interface UserRecord { id: string; email: string; salt: string; hash: string }
interface ResetToken { token: string; userId: string; expires: number }
interface Db {
  users: UserRecord[];
  profiles: Profile[];
  categories: Category[];
  transactions: Transaction[];
  notifications: AppNotification[];
  logs: AuditLog[];
  settings: SystemSettings;
  resetTokens: ResetToken[];
}

const DB_KEY = 'finplatform-db-v1';
const SESSION_KEY = 'finplatform-session-v1';

function load(): Db {
  const raw = storage.get(DB_KEY);
  if (raw) {
    try { return JSON.parse(raw) as Db; } catch { /* повреждённые данные — начинаем заново */ }
  }
  return { users: [], profiles: [], categories: [], transactions: [], notifications: [], logs: [], settings: DEFAULT_SETTINGS, resetTokens: [] };
}
let db = load();
const listeners = new Set<(p: Profile | null) => void>();
const txListeners = new Set<() => void>();

function save() { storage.set(DB_KEY, JSON.stringify(db)); }
const now = () => new Date().toISOString();
const delay = () => new Promise((r) => setTimeout(r, 120));

async function hashPassword(password: string, salt: string) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function currentUserId(): string | null { return storage.get(SESSION_KEY); }
function me(): Profile {
  const id = currentUserId();
  const p = db.profiles.find((x) => x.id === id);
  if (!p) throw new AppError('Сессия истекла. Войдите снова.');
  if (p.isBlocked) throw new AppError('Аккаунт заблокирован администратором.');
  return p;
}
function requireAdmin(): Profile {
  const p = me();
  if (p.role !== 'admin') throw new AppError('Недостаточно прав.');
  return p;
}
function log(actor: Profile | null, action: string, entity: string, details = '') {
  db.logs.unshift({ id: uid(), actorId: actor?.id ?? null, actorEmail: actor?.email ?? '—', action, entity, details, createdAt: now() });
  db.logs = db.logs.slice(0, 500);
}
function notify(userId: string, title: string, body: string) {
  db.notifications.unshift({ id: uid(), userId, title, body, isRead: false, createdAt: now() });
}
function emit() { const p = currentUserId() ? db.profiles.find((x) => x.id === currentUserId()) ?? null : null; listeners.forEach((l) => l(p)); }
function stats(userId: string): UserStats {
  const txs = db.transactions.filter((t) => t.userId === userId);
  return {
    txCount: txs.length,
    income: txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    expense: txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
  };
}
function validateTx(input: TransactionInput, userId: string) {
  if (!(input.amount > 0)) throw new AppError('Сумма должна быть больше 0');
  const cat = db.categories.find((c) => c.id === input.categoryId && c.userId === userId);
  if (!cat) throw new AppError('Категория не найдена');
}

// Синхронизация между вкладками одного браузера
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY) { db = load(); txListeners.forEach((l) => l()); emit(); }
  });
}

export const localApi: DataApi = {
  mode: 'local',
  auth: {
    async getSession() {
      const id = currentUserId();
      const p = db.profiles.find((x) => x.id === id) ?? null;
      if (p?.isBlocked) { storage.remove(SESSION_KEY); return null; }
      return p;
    },
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async signUp(email, password, fullName) {
      await delay();
      email = email.trim().toLowerCase();
      if (!db.settings.registrationOpen && db.users.length > 0) throw new AppError('Регистрация временно закрыта администратором.');
      if (db.users.some((u) => u.email === email)) throw new AppError('Пользователь с таким email уже существует');
      const id = uid();
      const salt = uid();
      db.users.push({ id, email, salt, hash: await hashPassword(password, salt) });
      const profile: Profile = {
        id, email, fullName: fullName.trim(), role: db.users.length === 1 ? 'admin' : 'user',
        currency: db.settings.defaultCurrency, theme: 'light', isBlocked: false, createdAt: now(),
      };
      db.profiles.push(profile);
      DEFAULT_CATEGORIES.forEach((c) => db.categories.push({ id: uid(), userId: id, ...c }));
      notify(id, 'Добро пожаловать в ФинПлатформу', 'Добавьте первую операцию, чтобы увидеть баланс и статистику.');
      log(profile, 'Регистрация', 'auth', profile.role === 'admin' ? 'Первый пользователь — назначен администратором' : '');
      save();
      return { needsConfirm: false };
    },
    async signIn(email, password) {
      await delay();
      const user = db.users.find((u) => u.email === email.trim().toLowerCase());
      if (!user || (await hashPassword(password, user.salt)) !== user.hash) throw new AppError('Неверный email или пароль');
      const p = db.profiles.find((x) => x.id === user.id)!;
      if (p.isBlocked) throw new AppError('Аккаунт заблокирован администратором.');
      storage.set(SESSION_KEY, user.id);
      log(p, 'Вход в систему', 'auth');
      save();
      emit();
    },
    async signOut() {
      const p = db.profiles.find((x) => x.id === currentUserId());
      if (p) { log(p, 'Выход из системы', 'auth'); save(); }
      storage.remove(SESSION_KEY);
      emit();
    },
    async requestReset(email) {
      await delay();
      const user = db.users.find((u) => u.email === email.trim().toLowerCase());
      if (!user) return {}; // не раскрываем, есть ли такой email
      const token = uid();
      db.resetTokens.push({ token, userId: user.id, expires: Date.now() + 30 * 60 * 1000 });
      save();
      return { devToken: token };
    },
    async resetWithToken(token, newPassword) {
      await delay();
      const t = db.resetTokens.find((x) => x.token === token && x.expires > Date.now());
      if (!t) throw new AppError('Ссылка недействительна или устарела. Запросите новую.');
      const user = db.users.find((u) => u.id === t.userId)!;
      user.salt = uid();
      user.hash = await hashPassword(newPassword, user.salt);
      db.resetTokens = db.resetTokens.filter((x) => x.token !== token);
      const p = db.profiles.find((x) => x.id === user.id)!;
      log(p, 'Сброс пароля', 'auth');
      save();
    },
    async updatePassword(currentPassword, newPassword) {
      const p = me();
      const user = db.users.find((u) => u.id === p.id)!;
      if ((await hashPassword(currentPassword, user.salt)) !== user.hash) throw new AppError('Текущий пароль указан неверно');
      user.salt = uid();
      user.hash = await hashPassword(newPassword, user.salt);
      log(p, 'Смена пароля', 'auth');
      notify(p.id, 'Пароль изменён', 'Если это были не вы, срочно смените пароль ещё раз.');
      save();
    },
    async resendConfirmation() { /* в локальном режиме подтверждение почты не используется */ },
    async handleCallback() { return { kind: 'confirmed' as const }; },
    async hasSession() { return !!currentUserId(); },
  },
  profile: {
    async update(patch) {
      const p = me();
      Object.assign(p, patch);
      log(p, 'Изменение профиля', 'profiles', Object.keys(patch).join(', '));
      save();
      emit();
      return { ...p };
    },
  },
  categories: {
    async list() { const p = me(); return db.categories.filter((c) => c.userId === p.id); },
    async create(input) {
      const p = me();
      if (!input.name.trim()) throw new AppError('Введите название категории');
      const c: Category = { id: uid(), userId: p.id, ...input, name: input.name.trim() };
      db.categories.push(c);
      save();
      return c;
    },
    async remove(id) {
      const p = me();
      if (db.transactions.some((t) => t.categoryId === id && t.userId === p.id)) throw new AppError('В категории есть операции — сначала перенесите или удалите их');
      db.categories = db.categories.filter((c) => !(c.id === id && c.userId === p.id));
      save();
    },
  },
  transactions: {
    async list() {
      await delay();
      const p = me();
      return db.transactions.filter((t) => t.userId === p.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    },
    async get(id) { const p = me(); return db.transactions.find((t) => t.id === id && t.userId === p.id) ?? null; },
    async create(input) {
      await delay();
      const p = me();
      validateTx(input, p.id);
      const t: Transaction = { id: uid(), userId: p.id, ...input, comment: input.comment.trim(), createdAt: now() };
      db.transactions.push(t);
      log(p, 'Добавлена операция', 'transactions', `${input.type === 'income' ? 'Доход' : 'Расход'} ${input.amount}`);
      save();
      txListeners.forEach((l) => l());
      return t;
    },
    async update(id, input) {
      await delay();
      const p = me();
      validateTx(input, p.id);
      const t = db.transactions.find((x) => x.id === id && x.userId === p.id);
      if (!t) throw new AppError('Операция не найдена');
      Object.assign(t, input, { comment: input.comment.trim() });
      log(p, 'Изменена операция', 'transactions', `Сумма ${input.amount}`);
      save();
      txListeners.forEach((l) => l());
      return { ...t };
    },
    async remove(id) {
      await delay();
      const p = me();
      const t = db.transactions.find((x) => x.id === id && x.userId === p.id);
      if (!t) throw new AppError('Операция не найдена');
      db.transactions = db.transactions.filter((x) => x !== t);
      log(p, 'Удалена операция', 'transactions', `Сумма ${t.amount}`);
      save();
      txListeners.forEach((l) => l());
    },
    subscribe(cb) { txListeners.add(cb); return () => txListeners.delete(cb); },
  },
  notifications: {
    async list() { const p = me(); return db.notifications.filter((n) => n.userId === p.id); },
    async markRead(id) { const p = me(); const n = db.notifications.find((x) => x.id === id && x.userId === p.id); if (n) n.isRead = true; save(); },
    async markAllRead() { const p = me(); db.notifications.filter((n) => n.userId === p.id).forEach((n) => (n.isRead = true)); save(); },
    async remove(id) { const p = me(); db.notifications = db.notifications.filter((n) => !(n.id === id && n.userId === p.id)); save(); },
  },
  admin: {
    async listUsers() { requireAdmin(); return db.profiles.map((p) => ({ ...p, ...stats(p.id) })); },
    async getUser(id) { requireAdmin(); const p = db.profiles.find((x) => x.id === id); return p ? { ...p, ...stats(p.id) } : null; },
    async userTransactions(id) { requireAdmin(); return db.transactions.filter((t) => t.userId === id).sort((a, b) => b.date.localeCompare(a.date)); },
    async setRole(id, role: Role) {
      const admin = requireAdmin();
      if (id === admin.id && role !== 'admin') throw new AppError('Нельзя снять роль администратора с самого себя');
      const p = db.profiles.find((x) => x.id === id);
      if (!p) throw new AppError('Пользователь не найден');
      p.role = role;
      notify(id, 'Изменена роль', `Администратор назначил вам роль «${role === 'admin' ? 'Администратор' : 'Пользователь'}».`);
      log(admin, 'Смена роли', 'profiles', `${p.email} → ${role}`);
      save();
      emit();
    },
    async setBlocked(id, blocked) {
      const admin = requireAdmin();
      if (id === admin.id) throw new AppError('Нельзя заблокировать самого себя');
      const p = db.profiles.find((x) => x.id === id);
      if (!p) throw new AppError('Пользователь не найден');
      p.isBlocked = blocked;
      if (!blocked) notify(id, 'Доступ восстановлен', 'Администратор разблокировал ваш аккаунт.');
      log(admin, blocked ? 'Блокировка пользователя' : 'Разблокировка пользователя', 'profiles', p.email);
      save();
    },
    async listLogs() { requireAdmin(); return db.logs; },
    async getSettings() { return db.settings; },
    async saveSettings(s) { const admin = requireAdmin(); db.settings = s; log(admin, 'Изменены настройки системы', 'settings'); save(); },
  },
};
