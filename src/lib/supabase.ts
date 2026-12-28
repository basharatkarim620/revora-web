import { createClient } from '@supabase/supabase-js';
import { ENV } from './env';

const SUPABASE_DIRECT_URL = ENV.SUPABASE_URL || 'https://soqgylafkwrrvlvuwbhw.supabase.co';

function resolveClientSupabaseUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const isHostedOnRevora =
      host === 'revoraesports.site' ||
      host === 'www.revoraesports.site' ||
      host.endsWith('.workers.dev');
    if (isHostedOnRevora) {
      return `${window.location.origin}/supabase`;
    }
  }
  return SUPABASE_DIRECT_URL;
}

export const SUPABASE_API_BASE = resolveClientSupabaseUrl();

// Client connects strictly with the public anon key (NEVER service_role).
// Uses same-origin /supabase proxy on Cloudflare so ISPs blocking *.supabase.co still work.
export const supabase = createClient(
  SUPABASE_API_BASE,
  ENV.SUPABASE_ANON_KEY || 'missing-anon-key-configure-env-local',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storageKey: 'sb-soqgylafkwrrvlvuwbhw-auth-token',
    },
  }
);
