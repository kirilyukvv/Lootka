import { useEffect, useState } from 'react'
import { FileUp, Plus } from 'lucide-react'
import { Hero } from '../components/Hero'
import { MonthSwitch } from '../components/MonthSwitch'
import { Button, Chip, ErrorText, Field, GroupLabel, Input, Select, Sheet, cx } from '../components/ui'
import { addManualTx, removeTx, sortTx, type Data } from '../lib/api'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../lib/categories'
import { dayName, t, type Key } from '../lib/i18n'
import { isUnsorted } from '../lib/logic'
import { money, todayISO } from '../lib/money'
import type { Tx } from '../lib/types'
import { useFamily } from '../store'
import { ImportSheet } from './Import'

const cat = (c: string) => t(`cat.${c}` as Key)

function label(tx: Tx): string {
  return tx.kind === 'internal' ? t('money.internal') : tx.category ? cat(tx.category) : t('money.unsorted')
}

function TxRow({ tx, data, onClick }: { tx: Tx; data: Data; onClick: () => void }) {
  const account = data.accounts.find((a) => a.id === tx.account_id)
  const member = data.members.find((m) => m.id === account?.member_id)
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
      <span aria-hidden className="size-2.5 shrink-0 rounded-full border border-foreground/30" style={{ background: member ? `var(--member-${member.color})` : undefined }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{tx.description || label(tx)}</span>
        <span className={cx('block truncate text-xs', isUnsorted(tx) ? 'text-warning' : 'text-muted-foreground')}>
          {label(tx)}
          {member && ` · ${member.name}`}
        </span>
      </span>
      <span className={cx('shrink-0 font-medium font-mono tabular-nums', tx.kind === 'internal' && 'text-muted-foreground')}>{money(tx.amount, tx.currency, { sign: true })}</span>
    </button>
  )
}

/** Category chips plus "inside the family". Used to sort one entry or to change it later. */
function Choices({ tx, busy, onPick }: { tx: Tx; busy: boolean; onPick: (c: { category: string } | { internal: true }) => void }) {
  const list = tx.amount > 0 && tx.op_type !== 'purchase' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  return (
    <div className={cx('flex flex-wrap gap-2', busy && 'pointer-events-none opacity-50')}>
      {tx.op_type !== 'purchase' && (
        <Chip on={tx.kind === 'internal'} onClick={() => onPick({ internal: true })}>
          {t(tx.amount > 0 ? 'sort.family' : 'sort.familyOut')}
        </Chip>
      )}
      {list.map((c) => (
        <Chip key={c} on={tx.kind === 'regular' && tx.category === c} onClick={() => onPick({ category: c })}>
          {cat(c)}
        </Chip>
      ))}
    </div>
  )
}

function TxHead({ tx }: { tx: Tx }) {
  return (
    <div>
      <p className="text-[2rem] leading-10 font-semibold tracking-tight font-mono tabular-nums">{money(tx.amount, tx.currency, { sign: true, cents: tx.amount % 1 !== 0 })}</p>
      {tx.orig_currency && tx.orig_amount != null && <p className="text-xs text-muted-foreground font-mono tabular-nums">{money(tx.orig_amount, tx.orig_currency, { cents: true })}</p>}
      <p className="font-medium">{tx.description}</p>
      <p className="text-xs text-muted-foreground">{dayName(tx.date)}</p>
    </div>
  )
}

/** "Sort your loot": one unsorted entry at a time. */
function SortSheet({ onClose }: { onClose: () => void }) {
  const { data, me, reload } = useFamily()
  const [skipped, setSkipped] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const left = data.txs.filter((x) => isUnsorted(x) && !skipped.includes(x.id))
  const tx = left[0]

  return (
    <Sheet title={t('sort.title')} onClose={onClose}>
      {tx ? (
        <>
          <p className="text-xs text-muted-foreground tabular-nums">{t('sort.left', { n: left.length })}</p>
          <TxHead tx={tx} />
          <p className="font-medium">{t(tx.amount > 0 ? 'sort.q.in' : 'sort.q.out')}</p>
          <Choices
            tx={tx}
            busy={busy}
            onPick={async (c) => {
              setBusy(true)
              setError('')
              try {
                await sortTx(data, tx, c)
                await reload()
              } catch {
                setError(t('err.generic'))
              }
              setBusy(false)
            }}
          />
          <ErrorText>{error}</ErrorText>
          <Button variant="ghost" onClick={() => setSkipped([...skipped, tx.id])}>
            {t('sort.skip')}
          </Button>
        </>
      ) : (
        <>
          <div className="flex items-end gap-3">
            <Hero character={me.character} moment="cheer" />
            <p className="flex-1 pb-4 text-[0.9375rem] font-medium">{t('sort.done')}</p>
          </div>
          <Button full onClick={onClose}>
            {t('common.done')}
          </Button>
        </>
      )}
    </Sheet>
  )
}

function EditSheet({ tx, onClose }: { tx: Tx; onClose: () => void }) {
  const { data, reload } = useFamily()
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  async function run(work: () => Promise<void>) {
    setBusy(true)
    try {
      await work()
      await reload()
      onClose()
    } catch {
      setError(t('err.generic'))
      setBusy(false)
    }
  }
  return (
    <Sheet title={confirm ? t('tx.removeTitle') : t('tx.category')} onClose={onClose}>
      <TxHead tx={tx} />
      {confirm ? (
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setConfirm(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" className="flex-1" disabled={busy} onClick={() => run(() => removeTx(tx.id))}>
            {t('common.remove')}
          </Button>
        </div>
      ) : (
        <>
          <Choices tx={tx} busy={busy} onPick={(c) => run(() => sortTx(data, tx, c))} />
          {tx.merchant && <p className="text-xs text-muted-foreground">{t('tx.applyAll', { name: tx.description })}</p>}
          {tx.source === 'manual' && (
            <Button variant="destructive" onClick={() => setConfirm(true)}>
              {t('common.remove')}
            </Button>
          )}
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  )
}

function AddSheet({ onClose }: { onClose: () => void }) {
  const { data, me, reload } = useFamily()
  const [income, setIncome] = useState(false)
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('groceries')
  const [date, setDate] = useState(todayISO())
  const [what, setWhat] = useState('')
  const own = data.accounts.filter((a) => a.currency === data.family.currency)
  const [accountId, setAccountId] = useState(own.find((a) => a.type === 'cash' && a.member_id === me.id)?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const value = Number(amount.replace(/\s/g, '').replace(',', '.'))

  async function save() {
    setBusy(true)
    try {
      await addManualTx(data, me, { amount: income ? value : -value, date, description: what.trim(), category, accountId: accountId || null })
      await reload()
      onClose()
    } catch {
      setError(t('err.generic'))
      setBusy(false)
    }
  }

  return (
    <Sheet title={t('money.add')} onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        {[false, true].map((inc) => (
          <Chip
            key={String(inc)}
            on={income === inc}
            onClick={() => {
              setIncome(inc)
              setCategory(inc ? 'salary' : 'groceries')
            }}
          >
            {t(inc ? 'tx.income' : 'tx.expense')}
          </Chip>
        ))}
      </div>
      <Field label={`${t('tx.amount')}, ${data.family.currency}`}>
        <Input inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />
      </Field>
      <Field label={t('tx.category')}>
        <Select value={category} onChange={(e) => setCategory(e.target.value)}>
          {(income ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
            <option key={c} value={c}>
              {cat(c)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('tx.what')}>
        <Input value={what} onChange={(e) => setWhat(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('tx.date')}>
          <Input type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={t('tx.account')}>
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {!own.some((a) => a.type === 'cash' && a.member_id === me.id) && <option value="">{t('fam.cash')}</option>}
            {own.map((a) => (
              <option key={a.id} value={a.id}>
                {a.bank === 'cash' ? t('fam.cash') : a.name}
                {a.last4 ? ` ·${a.last4}` : ''}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <ErrorText>{error}</ErrorText>
      <Button full disabled={busy || !(value > 0) || !date} onClick={save}>
        {t(income ? 'tx.addIncome' : 'tx.addExpense')}
      </Button>
    </Sheet>
  )
}

export function Money({ month, setMonth, action, clearAction }: { month: string; setMonth: (m: string) => void; action?: 'import' | 'sort'; clearAction: () => void }) {
  const { data } = useFamily()
  const [sheet, setSheet] = useState<'import' | 'sort' | 'add' | null>(action ?? null)
  const [editing, setEditing] = useState<Tx | null>(null)
  useEffect(() => {
    if (action) clearAction()
  }, [action, clearAction])

  const unsorted = data.txs.filter(isUnsorted).length
  const rows = data.txs.filter((x) => x.date.startsWith(month))
  const days = [...new Set(rows.map((x) => x.date))]

  return (
    <div className="flex flex-col gap-3">
      <MonthSwitch month={month} setMonth={setMonth} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => setSheet('import')}>
          <FileUp size={18} />
          {t('money.import')}
        </Button>
        <Button variant="outline" onClick={() => setSheet('add')}>
          <Plus size={18} />
          {t('money.add')}
        </Button>
      </div>
      {unsorted > 0 && (
        <Button full onClick={() => setSheet('sort')}>
          {t('money.sort')} · {unsorted}
        </Button>
      )}

      {!rows.length && <p className="py-8 text-center text-muted-foreground">{t('money.empty')}</p>}
      {days.map((day) => (
        <section key={day}>
          <GroupLabel>{dayName(day)}</GroupLabel>
          <div className="divide-y divide-border">
            {rows.filter((x) => x.date === day).map((x) => (
              <TxRow key={x.id} tx={x} data={data} onClick={() => setEditing(x)} />
            ))}
          </div>
        </section>
      ))}

      {sheet === 'import' && <ImportSheet onClose={() => setSheet(null)} onDone={(m) => m && setMonth(m)} />}
      {sheet === 'sort' && <SortSheet onClose={() => setSheet(null)} />}
      {sheet === 'add' && <AddSheet onClose={() => setSheet(null)} />}
      {editing && <EditSheet tx={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
