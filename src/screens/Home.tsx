import { ChevronRight, FileUp } from 'lucide-react'
import type { Go } from '../App'
import { Hero, Speech, OVERLAP, rowSize } from '../components/Hero'
import { MonthSwitch } from '../components/MonthSwitch'
import { Button, Card, GroupLabel } from '../components/ui'
import { t, type Key } from '../lib/i18n'
import { lifeEvents, moneyMap, quests } from '../lib/logic'
import { money } from '../lib/money'
import { useFamily } from '../store'

function Row({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className={strong ? 'font-medium' : 'text-muted-foreground'}>
        {label}
        {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
      </span>
      <span className={`font-mono tabular-nums ${strong ? 'text-lg font-semibold' : 'font-medium'}`}>{value}</span>
    </div>
  )
}

export function Home({ month, setMonth, go }: { month: string; setMonth: (m: string) => void; go: Go }) {
  const { data, me } = useFamily()
  const cur = data.family.currency
  const map = moneyMap(data.txs, month, cur)
  const balances = data.accounts.filter((a) => a.balance != null && a.currency === cur)
  const balance = balances.reduce((s, a) => s + a.balance!, 0)
  const events = lifeEvents(data.members).slice(0, 3)
  const quest = quests(data.txs, data.members, data.quests).find((q) => !q.done)

  const mood = !data.txs.length ? 'wave' : map.free >= 0 ? 'proud' : 'sad'
  const speech = !data.txs.length
    ? t('home.empty')
    : map.free >= 0
      ? t('home.free', { amount: money(map.free, cur) })
      : t('home.over', { amount: money(-map.free, cur) })

  const size = rowSize(data.members.length, 160)
  return (
    <div className="flex flex-col gap-4">
      <MonthSwitch month={month} setMonth={setMonth} />

      <div className="flex items-end justify-center pt-2">
        {data.members.map((m) => (
          <div key={m.id} className="flex flex-col items-center gap-1" style={{ width: size * 0.6, marginInline: (-size * OVERLAP) / 2 }}>
            <Hero character={m.character} size={size} moment={m.id === me.id ? mood : 'idle'} />
            <span className="max-w-full truncate text-xs font-medium">{m.name}</span>
          </div>
        ))}
      </div>
      <Speech>{speech}</Speech>

      {balances.length > 0 && (
        <div className="text-center">
          <p className="text-xs text-muted-foreground">{t('home.balance')}</p>
          <p className="font-mono text-[2rem] leading-10 font-semibold tracking-tight tabular-nums">{money(balance, cur)}</p>
        </div>
      )}

      {!data.txs.length ? (
        <Button full onClick={() => go('money', 'import')}>
          <FileUp size={18} />
          {t('money.import')}
        </Button>
      ) : (
        <Card>
          <h2 className="mb-1 text-lg leading-snug font-semibold">{t('map.title')}</h2>
          <Row label={t('map.income')} value={money(map.income, cur)} />
          <Row label={t('map.mandatory')} value={money(-map.mandatory, cur)} />
          <Row label={t('map.debt')} value={money(-map.debt, cur)} />
          <div className="my-1 border-t border-border" />
          <Row strong label={t('map.free')} hint={t('map.freeHint')} value={money(map.free, cur)} />
          <div className="my-1 border-t border-border" />
          <Row label={t('map.flexible')} value={money(-map.flexible, cur)} />
          <Row label={t('map.savings')} value={money(map.savings, cur)} />
          {map.internal > 0 && <Row label={t('map.internal')} value={money(map.internal, cur)} />}
          {map.otherCurrency > 0 && <p className="pt-2 text-xs text-muted-foreground">{t('map.otherCurrency', { n: map.otherCurrency })}</p>}
        </Card>
      )}

      {quest && (
        <button type="button" onClick={() => go('quests')} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left">
          <div className="flex-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t('nav.quests')}</p>
            <p className="font-medium">{t(`quest.${quest.key}.t` as Key)}</p>
          </div>
          <ChevronRight size={20} className="text-muted-foreground" />
        </button>
      )}

      <GroupLabel>{t('time.title')}</GroupLabel>
      <Card className="py-2">
        {events.length ? (
          events.map((e, i) => (
            <div key={i} className="flex items-baseline justify-between gap-3 py-1.5">
              <span>{t(e.key, { name: e.name })}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{e.years ? t('time.inYears', { n: e.years }) : t('time.thisYear')}</span>
            </div>
          ))
        ) : (
          <p className="py-1.5 text-muted-foreground">{t('time.empty')}</p>
        )}
      </Card>
    </div>
  )
}
