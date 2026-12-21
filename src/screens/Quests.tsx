import { useState } from 'react'
import { Check } from 'lucide-react'
import type { Go } from '../App'
import { Button, GroupLabel, cx } from '../components/ui'
import { confirmQuest } from '../lib/api'
import { t, type Key } from '../lib/i18n'
import { moneyMap, quests } from '../lib/logic'
import { money, todayISO } from '../lib/money'
import { useFamily } from '../store'

export function Quests({ go }: { go: Go }) {
  const { data, me, reload } = useFamily()
  const [busy, setBusy] = useState(false)
  const list = quests(data.txs, data.members, data.quests)
  const current = list.find((q) => !q.done)?.key
  const latest = data.txs[0]?.date.slice(0, 7) ?? todayISO().slice(0, 7)
  const free = moneyMap(data.txs, latest, data.family.currency).free

  const actions: Record<string, () => void> = {
    scout: () => go('money', data.txs.length ? 'sort' : 'import'),
    sort: () => go('money', data.txs.length ? 'sort' : 'import'),
    council: () => go('family'),
  }

  return (
    <div className="flex flex-col gap-3">
      <h1 className="min-h-11 content-center text-2xl font-semibold tracking-tight">{t('nav.quests')}</h1>
      <GroupLabel>{t('quest.title')}</GroupLabel>
      {list.map((q) => (
        <div key={q.key} className={cx('flex flex-col gap-3 rounded-2xl border p-4', q.done ? 'border-border bg-muted' : 'border-border bg-card')}>
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="font-medium">{t(`quest.${q.key}.t` as Key)}</p>
              <p className="text-muted-foreground">{t(`quest.${q.key}.d` as Key)}</p>
            </div>
            {q.done ? (
              <span className="flex items-center gap-1 rounded-4xl bg-loot px-2.5 py-1 text-[0.8125rem] font-semibold text-loot-foreground">
                <Check size={14} />
                {t('quest.done')}
              </span>
            ) : (
              q.progress && <span className="text-xs text-muted-foreground tabular-nums">{t('quest.progress', { n: q.progress[0], total: q.progress[1] })}</span>
            )}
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
          {!q.done && actions[q.key] && (
            <Button variant={current === q.key ? 'default' : 'outline'} onClick={actions[q.key]}>
              {q.key === 'council' ? t('fam.invite') : t('quest.go')}
            </Button>
          )}
        </div>
      ))}
      <p className="px-1 text-muted-foreground">{t('quest.next')}</p>
    </div>
  )
}
