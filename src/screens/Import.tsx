import { useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { Speech } from '../components/Hero'
import { Button, ErrorText, Field, Select, Sheet } from '../components/ui'
import { saveImport, type ImportResult } from '../lib/api'
import { StatementError, parseStatement, type ParsedAccount } from '../lib/import'
import { t } from '../lib/i18n'
import { useFamily } from '../store'

const BANK = { kaspi: 'Kaspi Gold', halyk: 'Halyk' }

/** Pick a PDF, read it on the device, check it against the bank's totals, save the rows. */
export function ImportSheet({ onClose, onDone }: { onClose: () => void; onDone: (month?: string) => void }) {
  const { data, me, reload } = useFamily()
  const input = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<ParsedAccount[] | null>(null)
  const [owners, setOwners] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const adults = data.members.filter((m) => m.role !== 'child')
  const known = (p: ParsedAccount) => data.accounts.some((a) => a.bank === p.bank && a.last4 === p.last4 && a.currency === p.currency)

  async function pick(file?: File) {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      setParsed((await parseStatement(file)).filter((p) => p.rows.length))
    } catch (e) {
      setError(t(e instanceof StatementError && e.code === 'totals_mismatch' ? 'imp.mismatch' : 'imp.unknown'))
    }
    setBusy(false)
  }

  async function save() {
    if (!parsed) return
    setBusy(true)
    setError('')
    try {
      const r = await saveImport(data, me, parsed, owners)
      await reload()
      setResult(r)
      onDone(r.added ? parsed.map((p) => p.periodEnd.slice(0, 7)).sort().pop() : undefined)
    } catch {
      setError(t('err.generic'))
    }
    setBusy(false)
  }

  return (
    <Sheet title={t('imp.title')} onClose={onClose}>
      {result ? (
        <>
          <Speech>
            {(result.added ? t('imp.result', { new: result.added, skipped: result.skipped }) : t('imp.repeat')) + (result.matched ? ' ' + t('imp.matched', { n: result.matched }) : '')}
          </Speech>
          <Button full onClick={onClose}>
            {t('common.done')}
          </Button>
        </>
      ) : parsed ? (
        <>
          {parsed.map((p, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <p className="font-medium">{t('imp.found', { bank: `${BANK[p.bank]} ${p.currency}`, last4: p.last4, n: p.rows.length })}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {p.periodStart} – {p.periodEnd}
              </p>
              {!known(p) && adults.length > 1 && (
                <Field label={t('imp.owner')}>
                  <Select value={owners[i] ?? me.id} onChange={(e) => setOwners({ ...owners, [i]: e.target.value })}>
                    {adults.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>
          ))}
          <ErrorText>{error}</ErrorText>
          <Button full disabled={busy || !parsed.length} onClick={save}>
            {t('imp.save')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">{busy ? t('imp.reading') : t('imp.how')}</p>
          <ErrorText>{error}</ErrorText>
          <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => void pick(e.target.files?.[0])} />
          <Button full disabled={busy} onClick={() => input.current?.click()}>
            <FileUp size={18} />
            {t('imp.pick')}
          </Button>
        </>
      )}
    </Sheet>
  )
}
