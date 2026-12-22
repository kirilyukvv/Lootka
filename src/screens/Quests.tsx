import { useState } from 'react'
import { Check } from 'lucide-react'
import type { Go } from '../App'
import { Button, GroupLabel, cx } from '../components/ui'
import { confirmQuest } from '../lib/api'
import { shortDate, t, type Key } from '../lib/i18n'
import { blindSpots, history, moneyMap, quests, weekly } from '../lib/logic'
import { money, todayISO } from '../lib/money'
import { useFamily } from '../store'

function Done({ label }: { label?: string }) {
  return (
    <span className="flex items-center gap-1 rounded-4xl bg-loot px-2.5 py-1 text-[0.8125rem] font-semibold text-loot-foreground">
      <Check size={14} />
      {label ?? t('quest.done')}
    </span>
  )
}

export function Quests({ go }: { go: Go }) {
  const { data, me, reload } = useFamily()
  const [busy, setBusy] = useState(false)
  const list = quests(data.txs, data.members, data.quests)
  const current = list.find((q) => !q.done)?.key
  const latest = data.txs[0]?.date.slice(0, 7) ?? todayISO().slice(0, 7)
  const free = moneyMap(data.txs, latest, data.family.currency).free

  const hist = history(data.txs)
  const week = weekly(data.imports)
  const blind = blindSpots(data.imports, todayISO())

  return (
    <div className="flex flex-col gap-3">
      <h1 className="min-h-11 content-center text-2xl font-semibold tracking-tight">{t('nav.quests')}</h1>
      <GroupLabel>{t('quest.weekly')}</GroupLabel>
      <div className={cx('flex flex-col gap-3 rounded-2xl border border-border p-4', week.done ? 'bg-muted' : 'bg-card')}>
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p className="font-medium">{t('quest.week.t')}</p>
            <p className="text-muted-foreground">{t('quest.week.d')}</p>
          </div>
          {week.done && <Done />}
        </div>
        <div className="flex items-end justify-between gap-3">
          <p className="font-mono text-[2rem] leading-10 font-semibold tracking-tight tabular-nums">
            {week.streak} <span className="font-sans text-base font-medium tracking-normal text-muted-foreground">{t('quest.week.streak')}</span>
          </p>
          <div className="flex gap-1.5 pb-2" aria-hidden>
            {week.recent.map((on, i) => (
              <span key={i} className={cx('size-3 rounded-full', on ? 'bg-loot' : 'border border-border')} />
            ))}
          </div>
        </div>
        {!week.done && (
          <Button variant={data.txs.length ? 'default' : 'outline'} onClick={() => go('money', 'import')}>
            {t('money.import')}
          </Button>
        )}
      </div>

      {blind.length > 0 && (
        <div className="px-1">
          <p className="font-medium">{t('quest.blind')}</p>
          <ul className="text-muted-foreground">
            {blind.slice(0, 5).map((b) => {
              const a = data.accounts.find((x) => x.id === b.account)
              return (
                <li key={b.account + b.from} className="flex justify-between gap-3">
                  <span className="truncate">
                    {a?.name}
                    {a?.last4 && ` ·${a.last4}`}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {shortDate(b.from)} – {b.to ? shortDate(b.to) : t('quest.blind.today')}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <GroupLabel>{t('quest.title')}</GroupLabel>
      {list.map((q) => (
        <div key={q.key} className={cx('flex flex-col gap-3 rounded-2xl border p-4', q.done ? 'border-border bg-muted' : 'border-border bg-card')}>
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="font-medium">{t(`quest.${q.key}.t` as Key)}</p>
              <p className="text-muted-foreground">{t(`quest.${q.key}.d` as Key)}</p>
            </div>
            {q.key === 'history' ? hist.level > 0 && <Done label={t(`quest.tier.${hist.level}` as Key)} /> : q.done && <Done />}
          </div>
          {!q.done && q.key === 'free' && data.txs.length > 0 && (
            <>
              <p className="text-[2rem] leading-10 font-semibold tracking-tight font-mono tabular-nums">{money(free, data.family.currency)}</p>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => go('home')}>
                  {t('map.title')}
                </Button>
                <Button
                  className="flex-1"
                  variant={current === 'free' ? 'default' : 'outline'}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    await confirmQuest(data.family.id, me.id, 'free').catch(() => {})
                    await reload()
                    setBusy(false)
                  }}
                >
                  {t('quest.free.confirm')}
                </Button>
              </div>
            </>
          )}
          {q.key === 'history' && (
            <>
              {hist.next && (
                <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
                  <div className="h-full rounded-full bg-loot" style={{ width: `${Math.min(100, (hist.months / (hist.next * 12)) * 100)}%` }} />
                </div>
              )}
              <p className="text-xs text-muted-foreground tabular-nums">
                {t('quest.history.have', { n: hist.months })}
                {hist.next && ' · ' + t('quest.history.next', { tier: t(`quest.tier.${hist.level + 1}` as Key), n: hist.next * 12 - hist.months })}
              </p>
              {hist.next && (
                <Button variant={current === 'history' && week.done ? 'default' : 'outline'} onClick={() => go('money', 'import')}>
                  {t('money.import')}
                </Button>
              )}
            </>
          )}
          {!q.done && q.key === 'council' && (
            <Button variant={current === 'council' ? 'default' : 'outline'} onClick={() => go('family')}>
              {t('fam.invite')}
            </Button>
          )}
        </div>
      ))}
      <p className="px-1 text-muted-foreground">{t('quest.next')}</p>
    </div>
  )
}
