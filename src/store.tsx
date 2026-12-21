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
  /** Why the first load failed, or empty. */
  error: string
  /** True after opening a password reset link, until a new password is saved. */
  recovery: boolean
  endRecovery: () => void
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
  const [error, setError] = useState('')
  const [recovery, setRecovery] = useState(false)
  const userId = session?.user.id

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const reload = useCallback(async () => {
    if (!userId) return
    // A phone waking up or a flaky network often fails the first request, so try twice before showing an error.
    for (let attempt = 1; ; attempt++) {
      try {
        setData(await loadData(userId))
        setError('')
        return
      } catch (e) {
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 800))
          continue
        }
        setError(e instanceof Error ? e.message : String(e))
        return
      }
    }
  }, [userId])

  useEffect(() => {
    setData(undefined)
    void reload()
  }, [reload])

  if (session === undefined) return null
  const me = data?.members.find((m) => m.user_id === userId) ?? null
  return <Ctx.Provider value={{ session, data, me, reload, error, recovery, endRecovery: () => setRecovery(false) }}>{children}</Ctx.Provider>
}
