import { useState } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { Hero, Speech, OVERLAP, rowSize } from '../components/Hero'
import { MemberForm, STAGE, SelfForm } from '../components/MemberForm'
import { Button, Chip, ErrorText, Field, Input, cx } from '../components/ui'
import { createFamily, joinFamily } from '../lib/api'
import { t, useLang, type Key } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import type { MemberColor, NewMember } from '../lib/types'
import { useStore } from '../store'

const COLORS: MemberColor[] = ['sky', 'coral', 'mint', 'lilac', 'sand']
const LIFESTYLE = ['no_debt', 'travel', 'home', 'education', 'pension', 'parents'] as const
const CONCERNS = ['disappears', 'debt', 'cant_save', 'big_expense'] as const

/** "Build your family": everyone added shows up as a hero, standing together. */
export function Onboarding() {
  useLang()
  const { reload } = useStore()
  const [step, setStep] = useState<'start' | 'join' | 'you' | 'family' | 'life' | 'concern'>('start')
  const [members, setMembers] = useState<NewMember[]>([])
  const [lifestyle, setLifestyle] = useState<string[]>([])
  const [concern, setConcern] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(work: () => Promise<void>, message: Key) {
    setBusy(true)
    setError('')
    try {
      await work()
      await reload()
    } catch {
      setError(t(message))
      setBusy(false)
    }
  }

  // The first member stands in the centre and never moves; the others take turns joining on the right and the left.
  const others = members.map((m, i): [NewMember, number] => [m, i]).slice(1)
  const right = others.filter(([, i]) => i % 2 === 1)
  const left = others.filter(([, i]) => i % 2 === 0).reverse()
  const size = rowSize(2 * right.length + 1, STAGE)
  const hero = ([m, i]: [NewMember, number]) => (
    <div key={i} className="relative flex shrink-0 flex-col items-center" style={{ width: size * 0.6, marginInline: (-size * OVERLAP) / 2 }}>
      <Hero character={m.character} size={size} moment={i === 0 ? 'idle' : i % 2 ? 'join-right' : 'join-left'} />
      <span className="absolute top-full mt-1 max-w-full truncate text-xs font-medium">{m.name}</span>
      {i > 0 && (
        <button
          type="button"
          aria-label={`${t('common.remove')}: ${m.name}`}
          onClick={() => setMembers(members.filter((_, j) => j !== i))}
          className="absolute -top-8 left-1/2 flex size-7 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-card"
        >
          <X size={14} />
        </button>
      )}
    </div>
  )
  const back = { join: 'start', you: 'start', family: 'you', life: 'family', concern: 'life' } as const
  const title = step === 'start' || step === 'join' ? 'Lootka' : t(`ob.${step}.title`)

  return (
    <div className={cx('h-full overflow-y-auto', (step === 'you' || step === 'family') && 'bg-stage')}>
      <div className="mx-auto flex min-h-full max-w-md flex-col gap-4 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="flex min-h-11 items-center gap-1">
        {step !== 'start' && (
          <Button variant="ghost" className="-ml-2 px-2" aria-label={t('common.back')} onClick={() => setStep(back[step])}>
            <ArrowLeft size={20} />
          </Button>
        )}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      </div>

      {step === 'start' && (
        <div className="flex flex-1 flex-col justify-center gap-3">
          <p className="mb-4 text-muted-foreground">{t('app.tagline')}</p>
          <Button full onClick={() => setStep('you')}>
            {t('ob.start')}
          </Button>
          <Button full variant="outline" onClick={() => setStep('join')}>
            {t('ob.haveCode')}
          </Button>
          <Button variant="ghost" className="text-muted-foreground" onClick={() => void supabase.auth.signOut()}>
            {t('fam.signOut')}
          </Button>
        </div>
      )}

      {step === 'join' && (
        <>
          <Field label={t('ob.code')}>
            <Input value={code} autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(e.target.value)} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button full disabled={busy || code.trim().length < 6} onClick={() => run(() => joinFamily(code), 'err.invite')}>
            {t('ob.join')}
          </Button>
        </>
      )}

      {step === 'you' && (
        <>
          <SelfForm
            color="sky"
            submitLabel={t('common.next')}
            onSubmit={(m) => {
              setMembers([m, ...members.slice(1)])
              setStep('family')
            }}
          />
        </>
      )}

      {step === 'family' && (
        <>
          <div className="flex items-end justify-center" style={{ height: STAGE }}>
            <div className="flex flex-1 basis-0 items-end justify-end">{left.map(hero)}</div>
            {hero([members[0], 0])}
            <div className="flex flex-1 basis-0 items-end justify-start">{right.map(hero)}</div>
          </div>
          <div className="flex-1" />
          {members.length < 5 && <MemberForm color={COLORS.find((c) => !members.some((m) => m.color === c)) ?? 'sand'} onSubmit={(m) => setMembers([...members, m])} />}
          <Button full onClick={() => setStep('life')}>
            {t('common.next')}
          </Button>
        </>
      )}

      {step === 'life' && (
        <>
          <p className="text-muted-foreground">{t('ob.life.sub')}</p>
          <div className="flex flex-wrap gap-2">
            {LIFESTYLE.map((l) => (
              <Chip
                key={l}
                on={lifestyle.includes(l)}
                onClick={() => setLifestyle(lifestyle.includes(l) ? lifestyle.filter((x) => x !== l) : lifestyle.length < 3 ? [...lifestyle, l] : lifestyle)}
              >
                {t(`life.${l}`)}
              </Chip>
            ))}
          </div>
          <div className="flex-1" />
          <Button full onClick={() => setStep('concern')}>
            {t('common.next')}
          </Button>
        </>
      )}

      {step === 'concern' && (
        <>
          <div className="flex flex-col gap-2">
            {CONCERNS.map((c) => (
              <Chip key={c} on={concern === c} onClick={() => setConcern(c)}>
                {t(`concern.${c}`)}
              </Chip>
            ))}
          </div>
          <div className="flex-1" />
          <Speech>{t('home.empty')}</Speech>
          <ErrorText>{error}</ErrorText>
          <Button full disabled={busy || !concern} onClick={() => run(() => createFamily(members[0].name, lifestyle, concern, members), 'err.generic')}>
            {t('ob.finish')}
          </Button>
        </>
      )}
      </div>
    </div>
  )
}
