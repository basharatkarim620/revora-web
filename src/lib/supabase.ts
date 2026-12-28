import { createClient } from '@supabase/supabase-js';
import { ENV } from './env';

// Client connects strictly with the public anon key (NEVER service_role).
// When env vars are not pasted yet, keep a safe placeholder so the UI renders a clear config notice.
export const supabase = createClient(
  ENV.SUPABASE_URL || 'https://soqgylafkwrrvlvuwbhw.supabase.co',
  ENV.SUPABASE_ANON_KEY || 'missing-anon-key-configure-env-local',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  }
);
