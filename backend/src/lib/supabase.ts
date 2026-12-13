import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? '';
const anon = process.env.SUPABASE_ANON_KEY ?? '';
const service = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

export const configured = Boolean(url && anon && service);

/** Клиент с правами сервера (обходит RLS) — используется только после проверки роли admin. */
export const adminClient: SupabaseClient | null = configured
  ? createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

/** Клиент от имени пользователя: все запросы проходят через Row Level Security. */
export function userClient(accessToken: string): SupabaseClient {
  return createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
