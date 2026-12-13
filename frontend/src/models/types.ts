// Модели предметной области (см. ЛР №3, «Ключевые модели»).
export type Role = 'user' | 'admin';
export type TxType = 'income' | 'expense';
export type Theme = 'light' | 'dark';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  currency: string;
  theme: Theme;
  isBlocked: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: TxType;
  color: string;
}

export interface Transaction {
  id: string;
  userId: string;
  categoryId: string;
  type: TxType;
  amount: number;
  date: string; // YYYY-MM-DD
  comment: string;
  createdAt: string;
}

export type TransactionInput = Pick<Transaction, 'categoryId' | 'type' | 'amount' | 'date' | 'comment'>;

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorEmail: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface SystemSettings {
  registrationOpen: boolean;
  defaultCurrency: string;
  maintenanceMessage: string;
}

export interface UserStats { txCount: number; income: number; expense: number }
