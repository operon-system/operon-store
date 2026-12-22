import { createClient } from "@supabase/supabase-js"

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://dswhacsoaxgpfnkaxnhz.supabase.co"
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ""
export const STORE_API_URL =
  import.meta.env.VITE_STORE_API_URL || `${SUPABASE_URL}/functions/v1/store-api`

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
