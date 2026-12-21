import { CATEGORIES } from './categories'
import type { Member, Tx } from './types'

export interface MoneyMap {
  income: number
  mandatory: number
  flexible: number
  debt: number
  savings: number
  free: number
  internal: number
  unsorted: number
  otherCurrency: number
  count: number
}

export const isUnsorted = (t: Tx) => t.kind === 'regular' && !t.category

/** One month in the family's currency. Internal transfers are neither income nor spending. */
export function moneyMap(txs: Tx[], month: string, currency: string): MoneyMap {
  const m: MoneyMap = { income: 0, mandatory: 0, flexible: 0, debt: 0, savings: 0, free: 0, internal: 0, unsorted: 0, otherCurrency: 0, count: 0 }
  for (const t of txs) {
    if (!t.date.startsWith(month)) continue
    m.count++
    if (t.currency !== currency) m.otherCurrency++
    else if (t.kind === 'internal') m.internal += t.amount < 0 ? -t.amount : 0
    else if (!t.category) m.unsorted++
    else {
      const group = CATEGORIES[t.category] ?? 'flexible'
      if (group === 'income') m.income += t.amount
      else m[group] -= t.amount // a refund lowers the spending it belongs to
    }
  }
  m.free = m.income - m.mandatory - m.debt
  return m
}

export interface LifeEvent {
  key: 'time.school' | 'time.university' | 'time.pension'
  name: string
  years: number
}

// Country profile for Kazakhstan: school at 6, school ends at 17, pension at 63.
const KZ = { school: 6, university: 17, pension: 63 }

/** Nearest life events from the members' ages. */
export function lifeEvents(members: Member[], year = new Date().getFullYear()): LifeEvent[] {
  const out: LifeEvent[] = []
  for (const m of members) {
    if (!m.birth_year) continue
    const at = (age: number) => m.birth_year! + age - year
    if (m.role === 'child') {
      if (at(KZ.school) >= 0) out.push({ key: 'time.school', name: m.name, years: at(KZ.school) })
      if (at(KZ.university) >= 0) out.push({ key: 'time.university', name: m.name, years: at(KZ.university) })
    } else if (at(KZ.pension) >= 0) out.push({ key: 'time.pension', name: m.name, years: at(KZ.pension) })
  }
  return out.sort((a, b) => a.years - b.years)
}

export interface QuestState {
  key: 'scout' | 'sort' | 'free' | 'council'
  done: boolean
  progress?: [number, number]
}

/** Week-one quests. Each is checked against real data, except "free", which the family confirms. */
export function quests(txs: Tx[], members: Member[], confirmed: string[]): QuestState[] {
  const sorted = txs.filter((t) => t.kind === 'regular' && t.category).length
  const unsorted = txs.filter(isUnsorted).length
  return [
    { key: 'scout', done: sorted >= 10, progress: [Math.min(sorted, 10), 10] },
    { key: 'sort', done: txs.length > 0 && unsorted === 0, progress: txs.length ? [txs.length - unsorted, txs.length] : undefined },
    { key: 'free', done: confirmed.includes('free') },
    { key: 'council', done: members.filter((m) => m.user_id).length >= 2 },
  ]
}
