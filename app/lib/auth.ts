import { supabase } from '../supabase'

export async function requireAuth(): Promise<{ userId: string; clientId: string } | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    window.location.href = '/'
    return null
  }

  const { data: userData } = await supabase
    .from('users')
    .select('client_id')
    .eq('id', user.id)
    .single()

  if (!userData) return null

  return { userId: user.id, clientId: userData.client_id }
}
