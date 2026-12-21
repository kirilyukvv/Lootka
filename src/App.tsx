import { useState } from 'react'
import { Coins, House, Scroll, Users } from 'lucide-react'
import { cx, Button } from './components/ui'
import { t, useLang, type Key } from './lib/i18n'
import { todayISO } from './lib/money'
import { Auth, NewPassword } from './screens/Auth'
import { Family } from './screens/Family'
import { Home } from './screens/Home'
import { Money } from './screens/Money'
import { Onboarding } from './screens/Onboarding'
import { Quests } from './screens/Quests'
import { supabase } from './lib/supabase'
import { useStore } from './store'

export type Tab = 'home' | 'money' | 'quests' | 'family'
/** What a screen can ask the shell to open. */
export type Go = (tab: Tab, action?: 'import' | 'sort') => void

const TABS: { id: Tab; icon: typeof House; label: Key }[] = [
  { id: 'home', icon: House, label: 'nav.home' },
  { id: 'money', icon: Coins, label: 'nav.money' },
  { id: 'quests', icon: Scroll, label: 'nav.quests' },
  { id: 'family', icon: Users, label: 'nav.family' },
]

export function App() {
  useLang()
  const { session, data, error, reload, recovery, endRecovery } = useStore()

  if (!session) return <Auth />
  if (recovery) return <NewPassword onDone={endRecovery} />
  if (data === undefined)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
        <p className="text-2xl font-semibold tracking-tight">Lootka</p>
        {error && (
          <>
            <p className="text-center text-muted-foreground">{t('err.load')}</p>
            <p className="text-center text-xs break-all text-muted-foreground">{error}</p>
            <Button onClick={() => void reload()}>{t('common.retry')}</Button>
            <Button variant="ghost" className="text-muted-foreground" onClick={() => void supabase.auth.signOut()}>
              {t('fam.signOut')}
            </Button>
          </>
        )}
      </div>
    )
  if (data === null) return <Onboarding />
  return <Shell key={session.user.id} />
}

function Shell() {
  const [tab, setTab] = useState<Tab>('home')
  const [action, setAction] = useState<'import' | 'sort' | undefined>()
  const [month, setMonth] = useState(todayISO().slice(0, 7))
  const go: Go = (next, act) => {
    setTab(next)
    setAction(act)
  }
  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <main className="flex-1 overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-6">
        {tab === 'home' && <Home month={month} setMonth={setMonth} go={go} />}
        {tab === 'money' && <Money month={month} setMonth={setMonth} action={action} clearAction={() => setAction(undefined)} />}
        {tab === 'quests' && <Quests go={go} />}
        {tab === 'family' && <Family />}
      </main>
      <nav className="grid grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
        {TABS.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => go(id)}
            className={cx('flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium', tab === id ? 'text-foreground' : 'text-muted-foreground')}
          >
            <Icon size={22} />
            {t(label)}
          </button>
        ))}
      </nav>
    </div>
  )
}
