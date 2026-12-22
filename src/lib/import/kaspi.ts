import type { OpType } from '../types'
import { type ParsedAccount, type ParsedRow, type TextItem, StatementError, cents, fingerprints, parseAmount, toLines } from './types'

// Kaspi Gold statement, parser version 1.
// Columns by x: date < 100, amount 100–235, operation 235–305, details >= 305. Rows are newest first.

const OPS: Record<string, OpType> = {
  Покупка: 'purchase',
  Перевод: 'transfer',
  Пополнение: 'topup',
  Снятие: 'withdrawal',
  Разное: 'other',
}
const TOTALS: Record<string, OpType> = {
  Пополнения: 'topup',
  Переводы: 'transfer',
  Покупки: 'purchase',
  Снятия: 'withdrawal',
  Разное: 'other',
}

const OWN = /^(С карты|Со счета) другого банка$/

const iso = (d: string) => `20${d.slice(6, 8)}-${d.slice(3, 5)}-${d.slice(0, 2)}`

export function isKaspi(items: TextItem[]): boolean {
  return items.some((i) => /по Kaspi Gold за период/.test(i.str))
}

export function parseKaspi(items: TextItem[]): ParsedAccount {
  const lines = toLines(items)
  const all = items.map((i) => i.str).join('\n')
  const period = all.match(/за период с (\d\d\.\d\d\.\d\d) по (\d\d\.\d\d\.\d\d)/)
  const card = all.match(/\*(\d{4})/)
  // A reissued card keeps its account, so the account number tells accounts apart when the statement has one.
  const account = all.match(/Номер счета:?\s*(KZ\w+)/)
  if (!period || !card) throw new StatementError('unknown_format', 'kaspi header')

  // The header prints the surname beside the card number and the first name beside the account number.
  // Transfers in other people's statements name this person as "First S.".
  const beside = (label: RegExp) => lines.find((l) => l.length > 1 && l.slice(1).some((i) => label.test(i.str)))?.[0].str.trim()
  const surname = beside(/Номер карты/)
  const firstName = beside(/Номер счета/)
  const holder = surname && firstName ? `${firstName} ${surname[0]}.` : undefined

  const totals = new Map<OpType, number>()
  let closing: number | undefined
  const rows: Omit<ParsedRow, 'fingerprint'>[] = []

  for (const line of lines) {
    const first = line[0].str.trim()
    if (first in TOTALS && line[1] && line[0].x < 100) totals.set(TOTALS[first], parseAmount(line[1].str))
    if (first.startsWith('Доступно на') && line[1] && /[+-]/.test(line[1].str)) closing = parseAmount(line[1].str)

    if (/^\d\d\.\d\d\.\d\d$/.test(first) && line[0].x < 100) {
      const amount = line.find((i) => i.x >= 100 && i.x < 235)
      const op = line.find((i) => i.x >= 235 && i.x < 305)
      const opType = op && OPS[op.str.trim()]
      if (!amount || !opType) throw new StatementError('unknown_format', 'kaspi row')
      const description = line.filter((i) => i.x >= 305).map((i) => i.str.trim()).join(' ')
      rows.push({
        date: iso(first),
        amount: parseAmount(amount.str),
        description,
        opType,
        // Money moved in from the same person's other bank is not income.
        kind: OWN.test(description) ? 'internal' : 'regular',
      })
    } else if (rows.length && line.length === 1) {
      // "(- 17,77 USD)" under the amount: what the merchant charged.
      const m = first.match(/^\(([+-]?\s?[\d\s]+,\d\d)\s([A-Z]{3})\)$/)
      if (m) {
        const last = rows[rows.length - 1]
        last.origAmount = parseAmount(m[1])
        last.origCurrency = m[2]
      }
    }
  }

  // Parsed rows must add up to the statement's own totals, or nothing is saved.
  for (const [type, total] of totals) {
    const sum = rows.filter((r) => r.opType === type).reduce((s, r) => s + cents(r.amount), 0)
    if (sum !== cents(total)) throw new StatementError('totals_mismatch', type)
  }
  if (totals.size < 4) throw new StatementError('unknown_format', 'kaspi totals')

  // Count twins from the oldest row, so a later statement gives the same fingerprints.
  const oldestFirst = [...rows].reverse()
  const fps = fingerprints(oldestFirst.map((r) => `${r.date}|${r.amount}|${r.opType}|${r.description}`))
  return {
    bank: 'kaspi',
    currency: 'KZT',
    last4: account ? account[1].slice(-4) : card[1],
    cardLast4: card[1],
    holder,
    periodStart: iso(period[1]),
    periodEnd: iso(period[2]),
    closingBalance: closing,
    rows: oldestFirst.map((r, i) => ({ ...r, fingerprint: fps[i] })),
  }
}
