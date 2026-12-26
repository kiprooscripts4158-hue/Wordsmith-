import { createClient } from '@supabase/supabase-js';

// Vite replaces these values during the production build. Keep the public
// project configuration available even when the deployment pipeline omits
// VITE_* build variables. These are publishable client credentials only.
const url = (import.meta.env.VITE_SUPABASE_URL || 'https://iqzekkiikzszwepuxrkl.supabase.co') as string;
const publishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_meoo8P3zNIQXQt3tuQcAcg_kHdT_EvA'
) as string;

export const hasSupabaseConfig = Boolean(url && publishableKey);

export const supabase = hasSupabaseConfig
  ? createClient(url!, publishableKey!, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;
