import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getDatabaseConfig } from './env';

const globalForSupabase = globalThis as unknown as {
  supabaseAdmin: SupabaseClient | undefined;
};

function getSupabaseUrl(): string {
  const { supabaseUrl } = getDatabaseConfig();
  const url = (supabaseUrl || process.env.SUPABASE_URL || '').trim();
  if (!url) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL belum diisi di .env');
  }
  return url;
}

function getSupabaseServerKey(): string {
  const { supabaseServiceRoleKey } = getDatabaseConfig();
  const key = (
    supabaseServiceRoleKey ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!key) {
    throw new Error(
      'Key Supabase belum diisi di .env (NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY atau SUPABASE_SERVICE_ROLE_KEY)'
    );
  }
  return key;
}

/**
 * Server-side Supabase client singleton for Next.js API routes and server helpers.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!globalForSupabase.supabaseAdmin) {
    globalForSupabase.supabaseAdmin = createClient(getSupabaseUrl(), getSupabaseServerKey(), {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return globalForSupabase.supabaseAdmin;
}

export function createSupabaseBrowserClient(): SupabaseClient {
  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return createClient(getSupabaseUrl(), anonKey);
}
