import { useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { t } from '../lib/i18n'
import type { Character, NewMember, Role } from '../lib/types'
import { Hero } from './Hero'
import { Button, Field, Input, cx } from './ui'

const CHARACTERS: Character[] = ['man', 'woman', 'boy', 'girl', 'grandpa', 'grandma']
const ROLES = ['partner', 'parent', 'child'] as const
type Gender = 'm' | 'f'
const HERO: Record<(typeof ROLES)[number], Record<Gender, Character>> = {
  partner: { m: 'man', f: 'woman' },
  parent: { m: 'grandpa', f: 'grandma' },
  child: { m: 'boy', f: 'girl' },
}

/** The height of the zone the onboarding heroes stand in, so they keep their place from one step to the next. */
export const STAGE = 300

function Choice({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cx('min-h-11 flex-1 rounded-lg border text-sm font-medium', on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background')}>
      {children}
    </button>
  )
}

/** The first member picks their own hero: one large hero, arrows and swipe to change it, then name and birth year. */
export function SelfForm({ color, submitLabel, onSubmit }: { color: NewMember['color']; submitLabel: string; onSubmit: (m: NewMember) => void }) {
  const [name, setName] = useState('')
  const [year, setYear] = useState('')
  const [character, setCharacter] = useState<Character>('man')
  const swipe = useRef<number | null>(null)
  const turn = (by: number) => setCharacter(CHARACTERS[(CHARACTERS.indexOf(character) + by + CHARACTERS.length) % CHARACTERS.length])
  const y = Number(year)
  const valid = name.trim() && (!year || (y >= 1920 && y <= new Date().getFullYear()))

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div
        className="flex items-end justify-between"
        style={{ height: STAGE }}
        onTouchStart={(e) => (swipe.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - (swipe.current ?? 0)
          if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1)
        }}
      >
        <Button variant="ghost" className="mb-28 px-2" aria-label={t('member.prev')} onClick={() => turn(-1)}>
          <ChevronLeft size={28} />
        </Button>
        <Hero character={character} size={STAGE} moment="wave" />
        <Button variant="ghost" className="mb-28 px-2" aria-label={t('member.next')} onClick={() => turn(1)}>
          <ChevronRight size={28} />
        </Button>
      </div>
      <div className="flex flex-col items-center">
        <p aria-live="polite" className="text-[0.9375rem] font-medium">
          {t(`char.${character}`)}
        </p>
        <div aria-hidden className="mt-2 flex gap-1.5">
          {CHARACTERS.map((c) => (
            <span key={c} className={cx('size-1.5 rounded-full', c === character ? 'bg-foreground' : 'bg-foreground/25')} />
          ))}
        </div>
      </div>
      <div className="flex-1" />
      <Field label={t('member.name')}>
        <Input value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t('member.birthYear')}>
        <Input value={year} inputMode="numeric" maxLength={4} placeholder="1990" onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />
      </Field>
      <Button full disabled={!valid} onClick={() => onSubmit({ name: name.trim(), birth_year: year ? y : null, role: 'self', character, color })}>
        {submitLabel}
      </Button>
    </div>
  )
}

/** Another family member: who they are, gender and age in one row, then the name. The hero follows from the first two. */
export function MemberForm({ color, primary, onSubmit }: { color: NewMember['color']; primary?: boolean; onSubmit: (m: NewMember) => void }) {
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [role, setRole] = useState<Exclude<Role, 'self'>>('partner')
  const [gender, setGender] = useState<Gender>('f')
  const valid = name.trim() && (!age || Number(age) <= 120)

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label={t('member.role')} className="flex gap-2">
        {ROLES.map((r) => (
          <Choice key={r} on={role === r} onClick={() => setRole(r)}>
            {t(`role.${r}`)}
          </Choice>
        ))}
      </div>
      <div className="flex gap-2">
        <div role="group" aria-label={t('member.gender')} className="flex flex-1 gap-2">
          <Choice on={gender === 'm'} onClick={() => setGender('m')}>
            {t('member.gender.m')}
          </Choice>
          <Choice on={gender === 'f'} onClick={() => setGender('f')}>
            {t('member.gender.f')}
          </Choice>
        </div>
        <Input className="flex-1" aria-label={t('member.age')} placeholder={t('member.age')} value={age} inputMode="numeric" maxLength={3} onChange={(e) => setAge(e.target.value.replace(/\D/g, ''))} />
      </div>
      <Input aria-label={t('member.name')} placeholder={t('member.name')} value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      <Button
        full
        variant={primary ? 'default' : 'outline'}
        disabled={!valid}
        onClick={() => {
          onSubmit({ name: name.trim(), birth_year: age ? new Date().getFullYear() - Number(age) : null, role, character: HERO[role][gender], color })
          setName('')
          setAge('')
        }}
      >
        {t('ob.family.add')}
      </Button>
    </div>
  )
}
