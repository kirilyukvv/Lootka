import { builtInCategory } from './categories'
import { blindSpots, history, weekly } from './logic'
import { expect, test } from 'vitest'
import { lifeEvents, moneyMap, quests } from './logic'
import type { Member, Tx } from './types'

const tx = (amount: number, category: string | null, extra: Partial<Tx> = {}) =>
  ({ id: String(Math.random()), date: '2026-12-05', amount, currency: 'KZT', category, kind: 'regular', ...extra }) as Tx

test('money map: internal transfers are neither income nor spending', () => {
  const m = moneyMap(
    [
      tx(500000, 'salary'),
      tx(-100000, 'housing'),
      tx(-30000, 'loan_payment'),
      tx(-20000, 'cafes'),
      tx(5000, 'cafes'), // refund
      tx(-70000, null, { kind: 'internal' }),
      tx(70000, null, { kind: 'internal' }),
      tx(-1000, null),
      tx(-10, 'travel', { currency: 'USD' }),
      tx(-999, 'cafes', { date: '2026-11-30' }),
    ],
    '2026-12',
    'KZT',
  )
  expect(m).toMatchObject({ income: 500000, mandatory: 100000, debt: 30000, flexible: 15000, free: 370000, internal: 70000, unsorted: 1, otherCurrency: 1 })
})

const member = (name: string, role: Member['role'], birth_year: number, user_id: string | null = null) => ({ name, role, birth_year, user_id }) as Member

test('life events come from ages, nearest first', () => {
  const e = lifeEvents([member('Dad', 'self', 1986), member('Kid', 'child', 2022)], 2026)
  expect(e.map((x) => [x.key, x.name, x.years])).toEqual([
    ['time.school', 'Kid', 2],
    ['time.university', 'Kid', 13],
    ['time.pension', 'Dad', 23],
  ])
})

test('quests are checked against data', () => {
  const q = quests([tx(-1, 'cafes'), tx(-1, null)], [member('A', 'self', 1990, 'u1'), member('B', 'partner', 1990, 'u2')], ['free'])
  expect(q.map((x) => x.done)).toEqual([false, true, true])
})

test('every row gets a category without asking anyone', () => {
  expect(builtInCategory('yandex.taxi', 'purchase', -900)).toBe('transport')
  expect(builtInCategory('qwerty 123', 'purchase', -900)).toBe('other')
  expect(builtInCategory('someone', 'transfer', -5000)).toBe('transfers_out')
  expect(builtInCategory('someone', 'topup', 5000)).toBe('transfers_in')
  expect(builtInCategory('зарплата', 'topup', 500000)).toBe('salary')
  expect(builtInCategory('банкомат', 'withdrawal', -10000)).toBe('cash')
})

test('history tiers grow with the months brought in', () => {
  const months = (n: number) => Array.from({ length: n }, (_, i) => ({ ...tx(-1, 'cafes'), date: `${2020 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-05` }))
  expect(history(months(5))).toMatchObject({ months: 5, level: 0, next: 1 })
  expect(history(months(12))).toMatchObject({ level: 1, next: 3 })
  expect(history(months(40))).toMatchObject({ level: 2, next: 5 })
  expect(history(months(60))).toMatchObject({ level: 3, next: null })
})

test('weekly streak forgives one missed week and ignores old history', () => {
  const now = new Date(2026, 11, 23) // a Wednesday
  const day = (weeks: number, back = 0) => new Date(2026, 11, 23 - weeks * 7 - back)
  const ago = (weeks: number) => ({ at: day(weeks).toISOString(), until: day(weeks, 2).toISOString().slice(0, 10) })
  expect(weekly([], now)).toMatchObject({ done: false, streak: 0 })
  expect(weekly([ago(0), ago(1), ago(2)], now)).toMatchObject({ done: true, streak: 3 })
  expect(weekly([ago(1), ago(2)], now)).toMatchObject({ done: false, streak: 2 })
  expect(weekly([ago(0), ago(2), ago(3)], now)).toMatchObject({ done: true, streak: 3 })
  expect(weekly([ago(0), ago(3)], now)).toMatchObject({ done: true, streak: 1 })
  expect(weekly([ago(0)], now).recent).toEqual([false, false, false, true])
  // A statement that ends months ago is history, not this week's upload.
  expect(weekly([{ at: now.toISOString(), until: '2025-12-31' }], now)).toMatchObject({ done: false, streak: 0 })
})

test('blind periods are the days no statement covers', () => {
  const imp = (account: string, from: string, until: string) => ({ account, from, until })
  const spots = blindSpots([imp('a', '2026-01-01', '2026-03-31'), imp('a', '2026-05-01', '2026-11-28'), imp('a', '2026-03-15', '2026-04-10'), imp('b', '2026-12-10', '2026-12-20')], '2026-12-22')
  expect(spots).toEqual([
    { account: 'a', from: '2026-11-29', to: null, days: 24 },
    { account: 'a', from: '2026-04-11', to: '2026-04-30', days: 20 },
  ])
})
