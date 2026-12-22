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

/** Years of history that earn a bigger achievement each. */
export const HISTORY_TIERS = [1, 3, 5]

export interface History {
  months: number
  /** How many tiers are reached: 0 none, 1 bronze, 2 silver, 3 gold. */
  level: number
  /** Years needed for the next tier, or null at the top. */
  next: number | null
}

/** The one-time history mission: the more months of transactions the family brings in, the bigger the achievement. */
export function history(txs: Tx[]): History {
  const months = new Set(txs.map((t) => t.date.slice(0, 7))).size
  const level = HISTORY_TIERS.filter((y) => months >= y * 12).length
  return { months, level, next: HISTORY_TIERS[level] ?? null }
}

const DAY = 86400000
/** Monday of the week a date falls in, as a day number. */
const weekOf = (d: Date) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - 4 * DAY) / (7 * DAY))

export interface Weekly {
  done: boolean
  /** Weeks with an upload in the current run, counting this week once it is done. */
  streak: number
  /** The last four weeks, oldest first, the current week last. */
  recent: boolean[]
}

/**
 * The weekly habit: bring in this week's transactions, on any day of the week.
 * Only a fresh statement counts: one that reaches into the 7 days before it was brought in. Old history does not.
 * One missed week is forgiven and does not count; two in a row end the streak.
 */
export function weekly(imports: { at: string; until: string | null }[], now = new Date()): Weekly {
  const fresh = imports.filter((i) => i.until && new Date(i.at).getTime() - new Date(i.until).getTime() < 8 * DAY)
  const weeks = new Set(fresh.map((i) => weekOf(new Date(i.at))))
  const current = weekOf(now)
  const done = weeks.has(current)
  let streak = 0
  for (let w = current; w > current - 520; w--) {
    if (weeks.has(w)) streak++
    else if (w === current) continue // this week is still open
    else if (!weeks.has(w - 1)) break
  }
  return { done, streak, recent: [3, 2, 1, 0].map((n) => weeks.has(current - n)) }
}

export interface Blind {
  account: string
  from: string
  /** Null when the blind period runs up to today. */
  to: string | null
  days: number
}

const dayNo = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY)
const isoOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)

/**
 * Days no statement covers, per account: holes between statements, and the stretch since the last one
 * once it is more than a week old. Newest first.
 */
export function blindSpots(imports: { account: string; from: string | null; until: string | null }[], today: string): Blind[] {
  const byAccount = new Map<string, [number, number][]>()
  for (const i of imports) {
    if (!i.from || !i.until) continue
    const list = byAccount.get(i.account) ?? []
    byAccount.set(i.account, list)
    list.push([dayNo(i.from), dayNo(i.until)])
  }
  const now = dayNo(today)
  const out: Blind[] = []
  for (const [account, spans] of byAccount) {
    spans.sort((a, b) => a[0] - b[0])
    let end = spans[0][1]
    for (const [from, until] of spans) {
      if (from > end + 1) out.push({ account, from: isoOf(end + 1), to: isoOf(from - 1), days: from - end - 1 })
      end = Math.max(end, until)
    }
    if (now - end > 7) out.push({ account, from: isoOf(end + 1), to: null, days: now - end })
  }
  return out.sort((a, b) => (a.from < b.from ? 1 : -1))
}

export interface QuestState {
  key: 'history' | 'free' | 'council'
  done: boolean
}

/** One-time quests. Each is checked against real data, except "free", which the family confirms. */
export function quests(txs: Tx[], members: Member[], confirmed: string[]): QuestState[] {
  return [
    { key: 'history', done: history(txs).level > 0 },
    { key: 'free', done: confirmed.includes('free') },
    { key: 'council', done: members.filter((m) => m.user_id).length >= 2 },
  ]
}
