import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Hero } from '../components/Hero'
import { MemberForm } from '../components/MemberForm'
import { Button, Card, ErrorText, GroupLabel, Sheet } from '../components/ui'
import { addMember, createInvite, resetFamily } from '../lib/api'
import { setLang, t, useLang } from '../lib/i18n'
import { money } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { MemberColor } from '../lib/types'
import { useFamily } from '../store'

const COLORS: MemberColor[] = ['sky', 'coral', 'mint', 'lilac', 'sand']

export function Family() {
  const lang = useLang()
  const { data, me, reload } = useFamily()
  const [adding, setAdding] = useState(false)
  const [invite, setInvite] = useState<{ name: string; code: string } | null>(null)
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState('')

  async function run(work: () => Promise<void>) {
    setError('')
    try {
      await work()
      await reload()
    } catch {
      setError(t('err.generic'))
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h1 className="min-h-11 content-center text-2xl font-semibold tracking-tight">{data.family.name}</h1>
      <ErrorText>{error}</ErrorText>

      <GroupLabel>{t('fam.members')}</GroupLabel>
      <Card className="flex flex-col gap-3">
        {data.members.map((m) => (
          <div key={m.id} className="flex items-center gap-3">
            <div className="flex w-12 justify-center">
              <Hero character={m.character} size={64} />
            </div>
            <div className="flex-1">
              <p className="font-medium">{m.name}</p>
              <p className="text-xs text-muted-foreground">
                {[t(`role.${m.id === me.id ? 'self' : m.role === 'self' ? 'partner' : m.role}`), m.birth_year, m.user_id && m.id !== me.id && t('fam.inApp')].filter(Boolean).join(' · ')}
              </p>
            </div>
            {!m.user_id && m.role !== 'child' && (
              <Button variant="outline" onClick={() => run(async () => setInvite({ name: m.name, code: m.invite_code ?? (await createInvite(m.id)) }))}>
                {t('fam.invite')}
              </Button>
            )}
          </div>
        ))}
        {data.members.length < 5 && (
          <Button variant="ghost" className="justify-start px-0" onClick={() => setAdding(true)}>
            <Plus size={18} />
            {t('ob.family.add')}
          </Button>
        )}
      </Card>

      <GroupLabel>{t('fam.accounts')}</GroupLabel>
      <Card className="flex flex-col gap-3">
        {data.accounts.length ? (
          data.accounts.map((a) => (
            <div key={a.id} className="flex items-baseline justify-between gap-3">
              <div>
                <p className="font-medium">
                  {a.bank === 'cash' ? t('fam.cash') : a.name}
                  {a.last4 && <span className="text-muted-foreground"> ·{a.last4}</span>}
                </p>
                <p className="text-xs text-muted-foreground">{data.members.find((m) => m.id === a.member_id)?.name}</p>
              </div>
              {a.balance != null && <span className="font-medium font-mono tabular-nums">{money(a.balance, a.currency)}</span>}
            </div>
          ))
        ) : (
          <p className="text-muted-foreground">{t('fam.noAccounts')}</p>
        )}
      </Card>

      <div className="mt-3 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={() => setLang(lang === 'en' ? 'ru' : 'en')}>
          {t('fam.language')}: {lang === 'en' ? 'English' : 'Русский'}
        </Button>
        <Button variant="outline" onClick={() => void supabase.auth.signOut()}>
          {t('fam.signOut')}
        </Button>
      </div>
      <Button variant="ghost" className="text-destructive" onClick={() => setResetting(true)}>
        {t('fam.reset')}
      </Button>

      {adding && (
        <Sheet title={t('ob.family.add')} onClose={() => setAdding(false)}>
          <MemberForm
            color={COLORS.find((c) => !data.members.some((m) => m.color === c)) ?? 'sand'}
            submitLabel={t('common.add')}
            onSubmit={(m) => {
              setAdding(false)
              void run(() => addMember(data.family.id, m))
            }}
          />
        </Sheet>
      )}
      {resetting && (
        <Sheet title={t('fam.reset')} onClose={() => setResetting(false)}>
          <p className="text-muted-foreground">{t('fam.reset.text')}</p>
          <Button
            full
            variant="destructive"
            onClick={() => {
              setResetting(false)
              void run(resetFamily)
            }}
          >
            {t('fam.reset.confirm')}
          </Button>
          <Button full variant="ghost" onClick={() => setResetting(false)}>
            {t('common.cancel')}
          </Button>
        </Sheet>
      )}
      {invite && (
        <Sheet title={`${t('fam.invite')}: ${invite.name}`} onClose={() => setInvite(null)}>
          <p className="text-muted-foreground">{t('fam.inviteCode')}</p>
          <p className="rounded-xl bg-muted p-4 text-center text-2xl font-semibold tracking-widest select-all">{invite.code}</p>
          <Button
            full
            onClick={() => {
              if (navigator.share) void navigator.share({ text: invite.code }).catch(() => {})
              else void navigator.clipboard?.writeText(invite.code)
              setInvite(null)
            }}
          >
            {t('fam.send')}
          </Button>
        </Sheet>
      )}
    </div>
  )
}
