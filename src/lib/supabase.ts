import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

/**
 * La clave publishable está diseñada para aplicaciones web. El acceso real
 * sigue limitado por las políticas RLS de la base de datos. Nunca se debe
 * exponer una secret key ni la clave service_role en variables VITE_*.
 */
export const supabase: SupabaseClient | null = url && publishableKey ? createClient(url, publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true },
  realtime: { params: { eventsPerSecond: 12 } },
}) : null

export const hasOnlineBackend = Boolean(supabase)
