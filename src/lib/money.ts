const SIGNS: Record<string, string> = { KZT: '₸', USD: '$', EUR: '€', RUB: '₽' }

/** "1 250 000 ₸", "−12 400 ₸": narrow space between thousands, sign after the amount. */
export function money(amount: number, currency = 'KZT', opts: { sign?: boolean; cents?: boolean } = {}): string {
  const abs = Math.abs(amount)
  const cents = opts.cents ?? (abs % 1 !== 0 && abs < 1000)
  const [int, frac] = abs.toFixed(cents ? 2 : 0).split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')
  const prefix = amount < 0 ? '−' : opts.sign && amount > 0 ? '+' : ''
  return `${prefix}${grouped}${frac ? ',' + frac : ''}\u00a0${SIGNS[currency] ?? currency}`
}

export const monthKey = (date: string) => date.slice(0, 7)

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
