import { builtInCategory, normaliseMerchant } from './categories'
import type { ParsedAccount } from './import'
import { supabase } from './supabase'
import type { Account, Family, Kind, Member, NewMember, Rule, Tx } from './types'

export interface Data {
  family: Family
  members: Member[]
  accounts: Account[]
  txs: Tx[]
  rules: Rule[]
  quests: string[]
  /** Each statement brought in: when, for which account, and the days it covers. */
  imports: { at: string; account: string; from: string | null; until: string | null }[]
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- rows are typed where they are used
function ok<T = any>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

const num = (v: unknown) => (v == null ? null : Number(v))

/** The server returns at most 1000 rows per request, and a year of statements is more than that, so read page by page. */
async function allTxs(fid: string): Promise<Tx[]> {
  const out: Tx[] = []
  for (let from = 0; ; from += 1000) {
    const page = ok<Tx[]>(
      await supabase.from('transactions').select('*').eq('family_id', fid).order('date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(from, from + 999),
    )
    out.push(...page)
    if (page.length < 1000) return out
  }
}

/** Everything the signed-in user's family has. Null when the user is not in a family yet. */
export async function loadData(userId: string): Promise<Data | null> {
  const mine = ok(await supabase.from('members').select('family_id').eq('user_id', userId).maybeSingle())
  if (!mine) return null
  const fid = mine.family_id
  const [family, members, accounts, txs, rules, quests, imports] = await Promise.all([
    supabase.from('families').select('*').eq('id', fid).single(),
    supabase.from('members').select('*').eq('family_id', fid).order('created_at'),
    supabase.from('accounts').select('*').eq('family_id', fid).order('created_at'),
    allTxs(fid),
    supabase.from('rules').select('*').eq('family_id', fid),
    supabase.from('quest_log').select('quest').eq('family_id', fid),
    supabase.from('imports').select('imported_at, account_id, period_start, period_end').eq('family_id', fid),
  ])
  return {
    family: ok(family),
    members: ok(members),
    accounts: ok(accounts).map((a: Account) => ({ ...a, balance: num(a.balance) })),
    // Rows saved before a rule existed get their category here, so nothing waits to be sorted by hand.
    txs: txs.map((t: Tx) => {
      const amount = Number(t.amount)
      const category = t.kind === 'regular' && !t.category ? builtInCategory(t.merchant ?? normaliseMerchant(t.description), t.op_type, amount) : t.category
      return { ...t, amount, category, orig_amount: num(t.orig_amount) }
    }),
    rules: ok(rules),
    quests: ok(quests).map((q: { quest: string }) => q.quest),
    imports: ok(imports).map((i: { imported_at: string; account_id: string; period_start: string | null; period_end: string | null }) => ({ at: i.imported_at, account: i.account_id, from: i.period_start, until: i.period_end })),
  }
}

export async function createFamily(name: string, lifestyle: string[], concern: string | null, members: NewMember[]) {
  ok(await supabase.rpc('create_family', { p_name: name, p_currency: 'KZT', p_lifestyle: lifestyle, p_concern: concern, p_members: members }))
}

export async function joinFamily(code: string) {
  ok(await supabase.rpc('join_family', { p_code: code }))
}

export async function createInvite(memberId: string): Promise<string> {
  return ok(await supabase.rpc('create_invite', { p_member: memberId }))
}

/** Deletes the whole family and everything in it, for every member. */
export async function resetFamily() {
  ok(await supabase.rpc('reset_family'))
}

export async function addMember(familyId: string, m: NewMember) {
  ok(await supabase.from('members').insert({ family_id: familyId, ...m }))
}

export async function confirmQuest(familyId: string, memberId: string, quest: string) {
  ok(await supabase.from('quest_log').upsert({ family_id: familyId, member_id: memberId, quest }, { onConflict: 'family_id,quest', ignoreDuplicates: true }))
}

/**
 * The category a new row is saved with: the family's own rule, or nothing.
 * Rows saved with nothing are filled from the built-in list each time they are loaded, so better built-in rules reach old rows too.
 */
export function categorise(rules: Rule[], description: string): { category: string | null; kind: Kind } {
  const rule = rules.find((r) => r.merchant === normaliseMerchant(description))
  if (rule) return { category: rule.kind === 'internal' ? null : rule.category, kind: rule.kind }
  return { category: null, kind: 'regular' }
}

export interface ImportResult {
  added: number
  skipped: number
  matched: number
}

/** Save parsed statement rows. Rows the family already has are skipped by fingerprint. */
export async function saveImport(data: Data, me: Member, parsed: ParsedAccount[], owners: Record<number, string>): Promise<ImportResult> {
  const fid = data.family.id
  const result: ImportResult = { added: 0, skipped: 0, matched: 0 }
  for (const [i, p] of parsed.entries()) {
    if (!p.rows.length) continue
    const same = (last4?: string) => data.accounts.find((a) => a.bank === p.bank && a.last4 === last4 && a.currency === p.currency)
    let account = same(p.last4) ?? same(p.cardLast4)
    const balance = p.closingBalance == null ? {} : { balance: p.closingBalance, balance_date: p.periodEnd }
    if (!account) {
      const name = `${p.bank === 'kaspi' ? 'Kaspi Gold' : 'Halyk'} ${p.currency}`
      account = ok(
        await supabase
          .from('accounts')
          .insert({ family_id: fid, member_id: owners[i] ?? me.id, name, bank: p.bank, type: 'card', currency: p.currency, last4: p.last4, holder: p.holder ?? null, ...balance })
          .select()
          .single(),
      ) as Account
    } else {
      const fresh = p.closingBalance != null && (!account.balance_date || account.balance_date <= p.periodEnd)
      const set = { ...(fresh ? balance : {}), ...(p.holder && p.holder !== account.holder ? { holder: p.holder } : {}), ...(account.last4 !== p.last4 ? { last4: p.last4 } : {}) }
      if (Object.keys(set).length) ok(await supabase.from('accounts').update(set).eq('id', account.id))
    }
    const imp = ok(
      await supabase
        .from('imports')
        .insert({ family_id: fid, account_id: account.id, bank: p.bank, period_start: p.periodStart, period_end: p.periodEnd, imported_by: me.id })
        .select('id')
        .single(),
    ) as { id: string }
    const rows = p.rows.map((r) => {
      const c = r.kind === 'internal' ? { category: null, kind: 'internal' as Kind } : categorise(data.rules, r.description)
      return {
        family_id: fid,
        account_id: account.id,
        import_id: imp.id,
        date: r.date,
        amount: r.amount,
        currency: p.currency,
        orig_amount: r.origAmount ?? null,
        orig_currency: r.origCurrency ?? null,
        description: r.description,
        merchant: normaliseMerchant(r.description),
        op_type: r.opType,
        category: c.category,
        kind: c.kind,
        source: 'import',
        fingerprint: r.fingerprint,
      }
    })
    const saved = ok(await supabase.from('transactions').upsert(rows, { onConflict: 'account_id,fingerprint', ignoreDuplicates: true }).select('id')) as unknown[]
    const added = saved.length
    ok(await supabase.from('imports').update({ new_count: added, skipped_count: rows.length - added }).eq('id', imp.id))
    result.added += added
    result.skipped += rows.length - added
  }
  result.matched = ok(await supabase.rpc('match_internal_transfers', { p_family: fid })) ?? 0
  return result
}

/** Sort one entry and teach the app: the same merchant or person is sorted the same way from now on. */
export async function sortTx(data: Data, tx: Tx, choice: { category: string } | { internal: true }) {
  const set = 'internal' in choice ? { kind: 'internal', category: null } : { kind: 'regular', category: choice.category }
  ok(await supabase.from('transactions').update(set).eq('id', tx.id))
  if (!tx.merchant) return
  // Other entries from the same merchant that nobody has set by hand follow along.
  ok(await supabase.from('transactions').update(set).eq('family_id', data.family.id).eq('merchant', tx.merchant).eq('kind', 'regular').is('category', null).is('pair_id', null))
  ok(await supabase.from('rules').upsert({ family_id: data.family.id, merchant: tx.merchant, ...set }, { onConflict: 'family_id,merchant' }))
}

export async function addManualTx(data: Data, me: Member, input: { amount: number; date: string; description: string; category: string; accountId: string | null }) {
  let accountId = input.accountId
  if (!accountId) {
    const cash = ok(
      await supabase.from('accounts').insert({ family_id: data.family.id, member_id: me.id, name: 'Cash', bank: 'cash', type: 'cash', currency: data.family.currency }).select('id').single(),
    ) as { id: string }
    accountId = cash.id
  }
  const account = data.accounts.find((a) => a.id === accountId)
  ok(
    await supabase.from('transactions').insert({
      family_id: data.family.id,
      account_id: accountId,
      date: input.date,
      amount: input.amount,
      currency: account?.currency ?? data.family.currency,
      description: input.description,
      merchant: normaliseMerchant(input.description),
      op_type: input.amount > 0 ? 'topup' : 'purchase',
      category: input.category,
      source: 'manual',
      fingerprint: `manual|${crypto.randomUUID()}`,
    }),
  )
}

export async function removeTx(id: string) {
  ok(await supabase.from('transactions').delete().eq('id', id))
}
