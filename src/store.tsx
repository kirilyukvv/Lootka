import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { loadData, type Data } from './lib/api'
import { supabase } from './lib/supabase'
import type { Member } from './lib/types'

interface Store {
  session: Session | null
  /** undefined while loading, null when the user has no family yet */
  data: Data | null | undefined
  me: Member | null
  reload: () => Promise<void>
  error: boolean
}

const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)
/** Inside the app shell the family is always loaded. */
export const useFamily = () => {
  const s = useContext(Ctx)
  return { data: s.data!, me: s.me!, reload: s.reload }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [data, setData] = useState<Data | null | undefined>(undefined)
  const [error, setError] = useState(false)
  const userId = session?.user.id

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const reload = useCallback(async () => {
    if (!userId) return
    try {
      setData(await loadData(userId))
      setError(false)
    } catch {
      setError(true)
    }
  }, [userId])

  useEffect(() => {
    setData(undefined)
    void reload()
  }, [reload])

  if (session === undefined) return null
  const me = data?.members.find((m) => m.user_id === userId) ?? null
  return <Ctx.Provider value={{ session, data, me, reload, error }}>{children}</Ctx.Provider>
}
