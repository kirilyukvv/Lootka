import { useState } from 'react'
import { t } from '../lib/i18n'
import type { Character, NewMember, Role } from '../lib/types'
import { Hero } from './Hero'
import { Button, Field, Input, cx } from './ui'

const CHARACTERS: Character[] = ['man', 'woman', 'boy', 'girl', 'grandpa', 'grandma']
const ROLES: Role[] = ['partner', 'child', 'parent']
const DEFAULT: Record<Role, Character> = { self: 'man', partner: 'woman', child: 'boy', parent: 'grandma' }

/** Name, birth year, role and hero for one family member. `self` hides the role. */
export function MemberForm({ self, color, submitLabel, onSubmit }: { self?: boolean; color: NewMember['color']; submitLabel: string; onSubmit: (m: NewMember) => void }) {
  const [name, setName] = useState('')
  const [year, setYear] = useState('')
  const [role, setRole] = useState<Role>(self ? 'self' : 'partner')
  const [character, setCharacter] = useState<Character>(DEFAULT[role])
  const y = Number(year)
  const valid = name.trim() && (!year || (y >= 1920 && y <= new Date().getFullYear()))

  return (
    <div className="flex flex-col gap-4">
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
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t('member.character')}</span>
        <div className="grid grid-cols-3 gap-2">
          {CHARACTERS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={character === c}
              onClick={() => setCharacter(c)}
              className={cx('flex h-28 flex-col items-center justify-end gap-1 rounded-xl pb-2 text-xs', character === c ? 'font-semibold' : 'text-muted-foreground')}
            >
              <span className={cx('transition-opacity', character !== c && 'opacity-40')}>
                <Hero character={c} color={color} size={64} moment={character === c ? 'wave' : 'idle'} />
              </span>
              {t(`char.${c}`)}
            </button>
          ))}
        </div>
      </div>
      <Button full disabled={!valid} onClick={() => onSubmit({ name: name.trim(), birth_year: year ? y : null, role, character, color })}>
        {submitLabel}
      </Button>
    </div>
  )
}
