import type { AuthCallback } from '../lib/authCallback';
import type {
  AppNotification, AuditLog, Category, Profile, Role, SystemSettings, Transaction, TransactionInput, UserStats,
} from '../models/types';

/** Единый интерфейс доступа к данным (слой Repository). UI и хуки работают только с ним. */
export interface DataApi {
  mode: 'supabase' | 'local';
  auth: {
    getSession(): Promise<Profile | null>;
    onChange(cb: (p: Profile | null) => void): () => void;
    signUp(email: string, password: string, fullName: string): Promise<{ needsConfirm: boolean }>;
    signIn(email: string, password: string): Promise<void>;
    signOut(): Promise<void>;
    requestReset(email: string): Promise<{ devToken?: string }>;
    resetWithToken(token: string, newPassword: string): Promise<void>;
    updatePassword(currentPassword: string, newPassword: string): Promise<void>;
    /** Повторная отправка письма подтверждения email */
    resendConfirmation(email: string): Promise<void>;
    /** Обработка возврата из письма: подтверждение email, восстановление пароля или ошибка (otp_expired и др.) */
    handleCallback(cb: AuthCallback): Promise<AuthCallbackResult>;
    /** Есть ли активная сессия (в т.ч. сессия восстановления пароля) */
    hasSession(): Promise<boolean>;
  };
  profile: {
    update(patch: Partial<Pick<Profile, 'fullName' | 'currency' | 'theme'>>): Promise<Profile>;
  };
  categories: {
    list(): Promise<Category[]>;
    create(input: Pick<Category, 'name' | 'type' | 'color'>): Promise<Category>;
    remove(id: string): Promise<void>;
  };
  transactions: {
    list(): Promise<Transaction[]>;
    get(id: string): Promise<Transaction | null>;
    create(input: TransactionInput): Promise<Transaction>;
    update(id: string, input: TransactionInput): Promise<Transaction>;
    remove(id: string): Promise<void>;
    subscribe(cb: () => void): () => void;
  };
  notifications: {
    list(): Promise<AppNotification[]>;
    markRead(id: string): Promise<void>;
    markAllRead(): Promise<void>;
    remove(id: string): Promise<void>;
  };
  admin: {
    listUsers(): Promise<(Profile & UserStats)[]>;
    getUser(id: string): Promise<(Profile & UserStats) | null>;
    userTransactions(id: string): Promise<Transaction[]>;
    setRole(id: string, role: Role): Promise<void>;
    setBlocked(id: string, blocked: boolean): Promise<void>;
    listLogs(): Promise<AuditLog[]>;
    getSettings(): Promise<SystemSettings>;
    saveSettings(s: SystemSettings): Promise<void>;
  };
}

export class AppError extends Error {
  constructor(message: string, public code?: string) { super(message); }
}

export interface AuthCallbackResult { kind: 'confirmed' | 'recovery' | 'error'; code?: string; message?: string }

export const DEFAULT_CATEGORIES: Pick<Category, 'name' | 'type' | 'color'>[] = [
  { name: 'Зарплата', type: 'income', color: '#16A34A' },
  { name: 'Подработка', type: 'income', color: '#0EA5A4' },
  { name: 'Подарки', type: 'income', color: '#7C5CFC' },
  { name: 'Продукты', type: 'expense', color: '#3D68F0' },
  { name: 'Транспорт', type: 'expense', color: '#D97706' },
  { name: 'Жильё и связь', type: 'expense', color: '#7C5CFC' },
  { name: 'Кафе и рестораны', type: 'expense', color: '#DC2626' },
  { name: 'Здоровье', type: 'expense', color: '#0EA5A4' },
  { name: 'Развлечения', type: 'expense', color: '#E11D74' },
  { name: 'Другое', type: 'expense', color: '#64748B' },
];

export const DEFAULT_SETTINGS: SystemSettings = { registrationOpen: true, defaultCurrency: 'KGS', maintenanceMessage: '' };
