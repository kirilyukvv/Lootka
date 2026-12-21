import type { OpType, Kind } from '../types'
import { type ParsedAccount, type ParsedRow, type TextItem, StatementError, cents, fingerprints, parseAmount } from './types'

// Halyk card account statement, parser version 1.
// One file holds KZT, USD and EUR sub-accounts. Rows are oldest first and span several text lines.
// Columns by x: dates < 100, description 100–220, amount 220–268, currency 268–310,
// income 310–375, expense 375–435, fee 435–485, card or IBAN >= 485.

const DATE = /^\d\d\.\d\d\.\d{4}$/
const iso = (d: string) => `${d.slice(6, 10)}-${d.slice(3, 5)}-${d.slice(0, 2)}`
const PURCHASE = 'Операция оплаты у коммерсанта'

export function isHalyk(items: TextItem[]): boolean {
  return items.some((i) => /Народный Банк Казахстана/.test(i.str)) && items.some((i) => /Выписка по счету/.test(i.str))
}

function classify(desc: string): { opType: OpType; kind: Kind; description: string } {
  if (desc.startsWith(PURCHASE)) return { opType: 'purchase', kind: 'regular', description: desc.slice(PURCHASE.length).trim() }
  // Currency exchange and moves between own sub-accounts are never income or spending.
  if (/^Конвертация/.test(desc)) return { opType: 'transfer', kind: 'internal', description: 'Конвертация' }
  if (/^Погашение задолженности по карт-счету/.test(desc))
    return { opType: 'transfer', kind: 'internal', description: 'Погашение задолженности по карт-счету' }
  if (/^Поступление перевода/.test(desc)) return { opType: 'topup', kind: 'regular', description: desc }
  if (/перевод/i.test(desc)) return { opType: 'transfer', kind: 'regular', description: desc }
  if (/снятие|выдача наличных/i.test(desc)) return { opType: 'withdrawal', kind: 'regular', description: desc }
  return { opType: 'other', kind: 'regular', description: desc }
}

export function parseHalyk(items: TextItem[]): ParsedAccount[] {
  const all = items.map((i) => i.str).join('\n')
  const period = all.match(/Период выписки: с (\d\d\.\d\d\.\d{4}) по (\d\d\.\d\d\.\d{4})/)
  if (!period) throw new StatementError('unknown_format', 'halyk header')

  // Sub-accounts by currency. Only the last 4 characters of each IBAN are kept; the ИИН is never read.
  const ibans = new Map<string, string>() // IBAN -> currency
  for (const m of all.matchAll(/Номер счета ([A-Z]{3}): (KZ\w+)/g)) ibans.set(m[2], m[1])
  if (!ibans.size) throw new StatementError('unknown_format', 'halyk accounts')
  const closing = new Map<string, number>()
  const out = all.match(/Исходящий остаток: (.+)/)
  if (out) for (const m of out[1].matchAll(/(-?[\d\s]+,\d\d) ([A-Z]{3})/g)) closing.set(m[2], parseAmount(m[1]))

  // The bank's own totals per currency: income, expense, fee.
  const totals = new Map<string, [number, number, number]>()
  const totalsAt = items.find((i) => i.str.trim() === 'Всего:')
  if (!totalsAt) throw new StatementError('unknown_format', 'halyk totals')

  const body = items
    .filter((i) => i.str.trim() && i.y > 50) // drop the page footer
    .filter((i) => i.page > totalsAt.page || (i.page === totalsAt.page && i.y < totalsAt.y))
    .sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)

  type Raw = { items: TextItem[] }
  const raws: Raw[] = []
  for (const it of body) {
    const s = it.str.trim()
    if (it.x < 60 && DATE.test(s)) raws.push({ items: [it] })
    else if (raws.length) raws[raws.length - 1].items.push(it)
    else if (it.x < 60 && /^[A-Z]{3}$/.test(s)) {
      const nums = body.filter((n) => n.page === it.page && Math.abs(n.y - it.y) < 2 && n.x > 300).map((n) => parseAmount(n.str))
      if (nums.length === 3) totals.set(s, nums as [number, number, number])
    }
  }

  const byCurrency = new Map<string, Omit<ParsedRow, 'fingerprint'>[]>()
  for (const raw of raws) {
    const head = raw.items[0]
    const sameLine = (i: TextItem) => i.page === head.page && Math.abs(i.y - head.y) < 2
    // A page break inside the table repeats the column header: stop the row there.
    const cut = raw.items.findIndex((i) => i.page !== head.page)
    const own = cut === -1 ? raw.items : raw.items.slice(0, cut)
    const cell = (min: number, max: number) => own.find((i) => sameLine(i) && i.x >= min && i.x < max)?.str.trim()
    const income = cell(310, 375)
    const expense = cell(375, 435)
    const fee = cell(435, 485)
    if (income === undefined || expense === undefined || fee === undefined) throw new StatementError('unknown_format', 'halyk row')

    const desc = own.filter((i) => i.x >= 100 && i.x < 220).map((i) => i.str.trim()).join(' ')
    const acct = own.filter((i) => i.x >= 485).map((i) => i.str.trim()).join(' ')
    const opCurrency = cell(268, 310) ?? 'KZT'
    const iban = acct.match(/KZ\w+/)?.[0]
    const currency = (iban && ibans.get(iban)) ?? acct.match(/\(([A-Z]{3})\)/)?.[1] ?? ([...ibans.values()].includes(opCurrency) ? opCurrency : 'KZT')
    const amount = parseAmount(income) + parseAmount(expense)
    const opAmount = parseAmount(cell(220, 268) ?? '0')
    const c = classify(desc)
    const rows = byCurrency.get(currency) ?? []
    byCurrency.set(currency, rows)
    rows.push({
      date: iso(head.str.trim()),
      amount,
      ...(opCurrency !== currency && opAmount ? { origAmount: opAmount, origCurrency: opCurrency } : {}),
      description: c.description,
      opType: c.opType,
      kind: c.kind,
    })
    if (parseAmount(fee) !== 0)
      rows.push({ date: iso(head.str.trim()), amount: -Math.abs(parseAmount(fee)), description: `Комиссия: ${c.description}`, opType: 'fee', kind: 'regular' })
  }

  for (const [currency, [income, expense, fee]] of totals) {
    const rows = byCurrency.get(currency) ?? []
    const sum = (f: (r: Omit<ParsedRow, 'fingerprint'>) => boolean) => rows.filter(f).reduce((s, r) => s + cents(r.amount), 0)
    const ok =
      sum((r) => r.opType !== 'fee' && r.amount > 0) === cents(income) &&
      sum((r) => r.opType !== 'fee' && r.amount < 0) === cents(expense) &&
      Math.abs(sum((r) => r.opType === 'fee')) === Math.abs(cents(fee))
    if (!ok) throw new StatementError('totals_mismatch', currency)
  }
  if (!totals.size) throw new StatementError('unknown_format', 'halyk totals')

  const last4 = (currency: string) => [...ibans].find(([, c]) => c === currency)?.[0].slice(-4) ?? ''
  return [...byCurrency].map(([currency, rows]) => {
    const fps = fingerprints(rows.map((r) => `${r.date}|${r.amount}|${r.opType}|${r.description}`))
    return {
      bank: 'halyk' as const,
      currency,
      last4: last4(currency),
      periodStart: iso(period[1]),
      periodEnd: iso(period[2]),
      closingBalance: closing.get(currency),
      rows: rows.map((r, i) => ({ ...r, fingerprint: fps[i] })),
    }
  })
}
