import { ChevronLeft, ChevronRight } from 'lucide-react'
import { monthName } from '../lib/i18n'
import { todayISO } from '../lib/money'
import { Button } from './ui'

function shift(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function MonthSwitch({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  return (
    <div className="flex items-center justify-between">
      <Button variant="ghost" className="-ml-2 px-2" aria-label="←" onClick={() => setMonth(shift(month, -1))}>
        <ChevronLeft size={20} />
      </Button>
      <h1 className="text-lg font-semibold">{monthName(month)}</h1>
      <Button variant="ghost" className="-mr-2 px-2" aria-label="→" disabled={month >= todayISO().slice(0, 7)} onClick={() => setMonth(shift(month, 1))}>
        <ChevronRight size={20} />
      </Button>
    </div>
  )
}
