import type { DataApi } from './api';
import { localApi } from './local';
import { createSupabaseApi } from './supabase';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Новый формат ключа Supabase — publishable (sb_publishable_…); старый anon-ключ тоже поддерживается
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

/** Если заданы ключи Supabase — облачная база, иначе локальный режим. */
export const api: DataApi = url && key ? createSupabaseApi(url, key) : localApi;
export { AppError } from './api';
