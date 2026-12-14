import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/**
 * The online service for accounts and sync, or null when it isn't set up (then the app works on the device only).
 * The publishable key is public by design: each user can reach only their own rows (Row Level Security).
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null

/**
 * Opened from the "forgot password" email: the link carries ?reset=1 (read before anything changes the address),
 * and Supabase also says so the moment it signs in from the link, which can be before the app starts listening.
 */
let fromResetLink = new URLSearchParams(location.search).has('reset')
supabase?.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') fromResetLink = true
})

/** True once, when the page was opened from the "forgot password" email; the marker is removed from the address. */
export function takeResetLink(): boolean {
  const was = fromResetLink
  fromResetLink = false
  const url = new URL(location.href)
  if (url.searchParams.has('reset')) {
    url.searchParams.delete('reset')
    history.replaceState(history.state, '', url)
  }
  return was
}
