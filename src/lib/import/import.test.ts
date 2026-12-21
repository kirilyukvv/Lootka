import { expect, test } from 'vitest'
import { parseItems } from './index'
import { StatementError, type TextItem } from './types'

// Made-up statements laid out like the real PDFs: [x, y, text] per page.
const page = (n: number, cells: [number, number, string][]): TextItem[] => cells.map(([x, y, str]) => ({ page: n, x, y, str }))

const kaspi = (purchases = '- 12 500,00 ₸') => [
  ...page(1, [
    [40, 699, 'ВЫПИСКА'],
    [40, 679, 'по Kaspi Gold за период с 01.01.26 по 05.01.26'],
    [327, 646, 'Номер карты:'], [403, 646, '*1234'],
    [43, 541, 'Доступно на 01.01.26'], [215, 541, '+ 10 000,00 ₸'],
    [49, 525, 'Пополнения'], [223, 525, '+ 500 000,00 ₸'],
    [49, 509, 'Переводы'], [226, 509, '- 20 000,00 ₸'],
    [49, 493, 'Покупки'], [226, 493, purchases],
    [49, 477, 'Снятия'], [231, 477, '+ 0,00 ₸'],
    [49, 461, 'Разное'], [254, 461, '+ 0,00 ₸'],
    [43, 446, 'Доступно на 05.01.26'], [209, 446, '+ 477 500,00 ₸'],
    [59, 406, 'Дата'], [134, 406, 'Сумма'], [243, 406, 'Операция'], [312, 406, 'Детали'],
    [52, 390, '05.01.26'], [140, 390, '- 1 000,00 ₸'], [257, 390, 'Покупка'], [311, 390, 'YANDEX.GO'],
    [52, 374, '05.01.26'], [140, 374, '- 1 000,00 ₸'], [257, 374, 'Покупка'], [311, 374, 'YANDEX.GO'],
    [52, 358, '04.01.26'], [129, 358, '- 20 000,00 ₸'], [254, 358, 'Перевод'], [311, 358, 'Анна К.'],
    [52, 342, '03.01.26'], [140, 342, '- 9 500,00 ₸'], [257, 342, 'Покупка'], [311, 342, 'SOME SHOP'], [363, 342, 'ABC'],
    [130, 326, '(- 19,00 USD)'],
  ]),
  ...page(2, [
    [70, 45, 'АО «Kaspi Bank», БИК CASPKZKA, www.kaspi.kz'],
    [52, 803, '02.01.26'], [140, 803, '- 3 000,00 ₸'], [257, 803, 'Покупка'], [311, 803, 'Столичный'],
    [52, 787, '02.01.26'], [137, 787, '+ 2 000,00 ₸'], [257, 787, 'Покупка'], [311, 787, 'Столичный'],
    [52, 771, '01.01.26'], [127, 771, '+ 500 000,00 ₸'], [238, 771, 'Пополнение'], [311, 771, 'Зарплата'],
  ]),
]

test('Kaspi Gold: rows, foreign amount, refund, twins', () => {
  const [a] = parseItems(kaspi())
  expect(a).toMatchObject({ bank: 'kaspi', currency: 'KZT', last4: '1234', periodStart: '2026-01-01', periodEnd: '2026-01-05', closingBalance: 477500 })
  expect(a.rows.map((r) => r.amount)).toEqual([500000, 2000, -3000, -9500, -20000, -1000, -1000]) // oldest first
  expect(a.rows[3]).toMatchObject({ description: 'SOME SHOP ABC', origAmount: -19, origCurrency: 'USD' })
  expect(a.rows[4]).toMatchObject({ opType: 'transfer', description: 'Анна К.' })
  expect(new Set(a.rows.map((r) => r.fingerprint)).size).toBe(7) // two identical taxi rides stay two rows
})

test('Kaspi Gold: rows that do not add up to the totals are refused', () => {
  expect(() => parseItems(kaspi('- 99 999,00 ₸'))).toThrow(StatementError)
})

const halykRow = (y: number, d: string, desc: string[], amount: string, cur: string, inc: string, exp: string, acct: string[]): [number, number, string][] => [
  [26, y, d], [72, y, d],
  ...desc.map((s, i): [number, number, string] => [120, y - i * 9, s]),
  [225, y, amount], [279, y, cur], [330, y, inc], [395, y, exp], [458, y, '0,00'],
  ...acct.map((s, i): [number, number, string] => [495, y - i * 9, s]),
]
const halyk = [
  ...page(1, [
    [340, 789, 'АО "Народный Банк Казахстана"'],
    [264, 715, 'Выписка по счету'],
    [23, 664, 'ИИН: 000000000000'],
    [340, 664, 'Период выписки: с 01.12.2026 по 10.12.2026'],
    [23, 637, 'Номер счета KZT: KZ000000000000001111'],
    [23, 627, 'Номер счета USD: KZ000000000000002222'],
    [340, 627, 'Исходящий остаток: 45 000,00 KZT; 10,00 USD; 0,00 EUR;'],
    [32, 461, 'Всего:'],
    [36, 449, 'USD'], [333, 449, '10,00'], [399, 449, '0,00'], [458, 449, '0,00'],
    [36, 436, 'KZT'], [324, 436, '60 000,00'], [388, 436, '-15 000,00'], [458, 436, '0,00'],
    ...halykRow(424, '02.12.2026', ['Поступление перевода'], '60 000,00', 'KZT', '60 000,00', '0,00', ['440563******0000']),
    ...halykRow(400, '03.12.2026', ['Конвертация клиентом в', 'Homebank'], '-5 000,00', 'KZT', '0,00', '-5 000,00', ['KZ000000000000001111', '(KZT)']),
    ...halykRow(376, '03.12.2026', ['Конвертация клиентом в', 'Homebank'], '5 000,00', 'KZT', '10,00', '0,00', ['KZ000000000000002222', '(USD)']),
    [23, 37, 'Выписка по счету: договор №000'], [559, 37, '1'],
  ]),
  ...page(2, [
    [26, 800, 'Дата'], [128, 800, 'Описание операции'],
    ...halykRow(770, '05.12.2026', ['Операция оплаты у', 'коммерсанта SOME', 'SUPERMARKET'], '-10 000,00', 'KZT', '0,00', '-10 000,00', ['440563******0000']),
    [23, 37, 'Выписка по счету: договор №000'], [559, 37, '2'],
  ]),
]

test('Halyk: sub-accounts, wrapped rows, exchange is internal', () => {
  const accounts = parseItems(halyk)
  const kzt = accounts.find((a) => a.currency === 'KZT')!
  const usd = accounts.find((a) => a.currency === 'USD')!
  expect(kzt).toMatchObject({ bank: 'halyk', last4: '1111', periodStart: '2026-12-01', closingBalance: 45000 })
  expect(kzt.rows.map((r) => [r.amount, r.opType, r.kind, r.description])).toEqual([
    [60000, 'topup', 'regular', 'Поступление перевода'],
    [-5000, 'transfer', 'internal', 'Конвертация'],
    [-10000, 'purchase', 'regular', 'SOME SUPERMARKET'],
  ])
  expect(usd.rows).toMatchObject([{ amount: 10, kind: 'internal', origAmount: 5000, origCurrency: 'KZT' }])
  expect(JSON.stringify(accounts)).not.toContain('000000000000') // no ИИН, no full IBAN
})

test('Unknown file', () => {
  expect(() => parseItems(page(1, [[10, 10, 'Hello']]))).toThrow('unknown_format')
})
