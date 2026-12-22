import type { OpType, Kind } from '../types'

/** One piece of text from a PDF page with its position (PDF points, y grows upward). */
export interface TextItem {
  page: number
  x: number
  y: number
  str: string
}

export interface ParsedRow {
  date: string // YYYY-MM-DD
  amount: number // signed, account currency
  origAmount?: number
  origCurrency?: string
  description: string
  opType: OpType
  kind: Kind
  fingerprint: string
}

/** One account's worth of rows. A Halyk file holds one per currency. */
export interface ParsedAccount {
  bank: 'kaspi' | 'halyk'
  currency: string
  last4: string
  /** The card's last 4 digits when `last4` is the account's: accounts saved by card before are found by it. */
  cardLast4?: string
  /** The account owner as other people's statements name them, such as "Anna K.". */
  holder?: string
  periodStart: string
  periodEnd: string
  closingBalance?: number
  rows: ParsedRow[]
}

/** Thrown when the file is not what the parser expects or rows do not add up to the bank's totals. */
export class StatementError extends Error {
  code: 'unknown_format' | 'totals_mismatch'
  constructor(code: 'unknown_format' | 'totals_mismatch', detail = '') {
    super(`${code}${detail ? ': ' + detail : ''}`)
    this.code = code
  }
}

/** "- 10 642,20 ₸" or "-2 850,00" -> -10642.2 */
export function parseAmount(s: string): number {
  const clean = s.replace(/[\s\u00a0\u202f]/g, '').replace(/[^\d,.+-]/g, '').replace(',', '.')
  const n = Number(clean)
  if (!Number.isFinite(n)) throw new StatementError('unknown_format', `amount "${s}"`)
  return n
}

export const cents = (n: number) => Math.round(n * 100)

/** Identical rows on one day are normal, so each gets its position among its twins. */
export function fingerprints(keys: string[]): string[] {
  const seen = new Map<string, number>()
  return keys.map((k) => {
    const n = (seen.get(k) ?? 0) + 1
    seen.set(k, n)
    return `${k}|${n}`
  })
}

/** Group items into lines by page and y, each line sorted left to right, lines top to bottom. */
export function toLines(items: TextItem[]): TextItem[][] {
  const lines = new Map<string, TextItem[]>()
  for (const it of items) {
    if (!it.str.trim()) continue
    const key = `${it.page}:${Math.round(it.y)}`
    let line = lines.get(key)
    if (!line) lines.set(key, (line = []))
    line.push(it)
  }
  return [...lines.values()]
    .map((l) => l.sort((a, b) => a.x - b.x))
    .sort((a, b) => a[0].page - b[0].page || b[0].y - a[0].y)
}
