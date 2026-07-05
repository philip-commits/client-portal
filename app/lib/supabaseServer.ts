import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

// Server Component / Server Action client that reads the caller's session from
// cookies, so it acts as that user under RLS. Use for anything that should
// respect the logged-in user's own access.
export async function createSupabaseServerClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        },
      },
    }
  )
}

// Service-role client that bypasses RLS entirely. Only call this from staff
// Server Actions, and only after verifying the caller is staff — this key
// has full database access.
export function createSupabaseServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

// Verifies the current request belongs to a logged-in staff user. Server
// Actions aren't covered by proxy.ts matchers (a route/matcher change could
// silently drop coverage), so every staff action must call this itself
// rather than trusting proxy.ts alone.
export async function requireStaffUser() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'staff') throw new Error('Not authorized')

  return { userId: user.id }
}
