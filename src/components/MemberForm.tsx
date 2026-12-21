import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { t } from '../lib/i18n'
import type { Character, NewMember, Role } from '../lib/types'
import { Hero } from './Hero'
import { Button, Field, Input, cx } from './ui'

const CHARACTERS: Character[] = ['man', 'woman', 'boy', 'girl', 'grandpa', 'grandma']
const ROLES: Role[] = ['partner', 'child', 'parent']
const DEFAULT: Record<Role, Character> = { self: 'man', partner: 'woman', child: 'boy', parent: 'grandma' }

/** One family member: the hero, large, with arrows and swipe to change it, then role, name and birth year. `self` hides the role. */
export function MemberForm({ self, big, color, submitLabel, onSubmit }: { self?: boolean; big?: boolean; color: NewMember['color']; submitLabel: string; onSubmit: (m: NewMember) => void }) {
  const [name, setName] = useState('')
  const [year, setYear] = useState('')
  const [role, setRole] = useState<Role>(self ? 'self' : 'partner')
  const [character, setCharacter] = useState<Character>(DEFAULT[role])
  const swipe = useRef<number | null>(null)
  const turn = (by: number) => setCharacter(CHARACTERS[(CHARACTERS.indexOf(character) + by + CHARACTERS.length) % CHARACTERS.length])
  const y = Number(year)
  const valid = name.trim() && (!year || (y >= 1920 && y <= new Date().getFullYear()))

  return (
    <div className={cx('flex flex-col gap-4', big && 'flex-1')}>
      <div
        className={cx('flex items-center justify-between', big && 'flex-1')}
        onTouchStart={(e) => (swipe.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - (swipe.current ?? 0)
          if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1)
        }}
      >
        <Button variant="ghost" className="px-2" aria-label={t('member.prev')} onClick={() => turn(-1)}>
          <ChevronLeft size={28} />
        </Button>
        <div className="flex flex-col items-center">
          <Hero character={character} color={color} size={big ? 340 : 200} white={big} moment="wave" />
          <p aria-live="polite" className="text-[0.9375rem] font-medium">
            {t(`char.${character}`)}
          </p>
          <div aria-hidden className="mt-2 flex gap-1.5">
            {CHARACTERS.map((c) => (
              <span key={c} className={cx('size-1.5 rounded-full', c === character ? 'bg-foreground' : 'bg-foreground/25')} />
            ))}
          </div>
        </div>
        <Button variant="ghost" className="px-2" aria-label={t('member.next')} onClick={() => turn(1)}>
          <ChevronRight size={28} />
        </Button>
      </div>
      {!self && (
        <div className="grid grid-cols-3 gap-2">
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={role === r}
              onClick={() => {
                setRole(r)
                setCharacter(DEFAULT[r])
              }}
              className={cx('min-h-11 rounded-lg border text-sm font-medium', role === r ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}
            >
              {t(`role.${r}`)}
            </button>
          ))}
        </div>
      )}
      <Field label={t('member.name')}>
        <Input value={name} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t('member.birthYear')}>
        <Input value={year} inputMode="numeric" maxLength={4} placeholder="1990" onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />
      </Field>
      <Button full disabled={!valid} onClick={() => onSubmit({ name: name.trim(), birth_year: year ? y : null, role, character, color })}>
        {submitLabel}
      </Button>
    </div>
  )
}
