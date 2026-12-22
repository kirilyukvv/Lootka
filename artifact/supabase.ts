// A stand-in for the Supabase client, used only by the artifact build (vite.artifact.config.ts).
// An artifact page cannot reach the network, so the same app runs on data kept in this browser (IndexedDB).
// It implements just the calls the app makes.

type Row = Record<string, unknown>
type Db = Record<string, Row[]>
const TABLES = ['families', 'members', 'accounts', 'imports', 'transactions', 'rules', 'quest_log']
const USER = 'local-user'
const session = { user: { id: USER }, access_token: 'local' }

let db: Db = Object.fromEntries(TABLES.map((t) => [t, []]))
const uid = () => crypto.randomUUID()

// ---- persistence: one JSON document in IndexedDB; the app still works without it ----
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('lootka-artifact', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('kv')
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}
const loaded: Promise<void> = (async () => {
  try {
    const store = (await idb()).transaction('kv').objectStore('kv').get('db')
    const saved = await new Promise<Db | undefined>((resolve, reject) => {
      store.onsuccess = () => resolve(store.result as Db | undefined)
      store.onerror = () => reject(store.error)
    })
    if (saved) db = { ...db, ...saved }
  } catch {
    // no storage here: data lasts until the page is closed
  }
})()
let timer: ReturnType<typeof setTimeout> | undefined
function persist() {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    try {
      ;(await idb()).transaction('kv', 'readwrite').objectStore('kv').put(db, 'db')
    } catch {
      // see above
    }
  }, 300)
}

// ---- queries ----
const fail = (message: string) => ({ data: null, error: { message, status: 400 } })

class Query implements PromiseLike<{ data: unknown; error: { message: string } | null }> {
  private filters: ((r: Row) => boolean)[] = []
  private orders: [string, boolean][] = []
  private window?: [number, number]
  private one: 'single' | 'maybe' | null = null
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
  private payload: Row[] = []
  private conflict: string[] = []
  private ignore = false
  private table: string
  constructor(table: string) {
    this.table = table
  }

  select() {
    return this
  }
  insert(rows: Row | Row[]) {
    this.op = 'insert'
    this.payload = [rows].flat()
    return this
  }
  upsert(rows: Row | Row[], opts: { onConflict: string; ignoreDuplicates?: boolean }) {
    this.op = 'upsert'
    this.payload = [rows].flat()
    this.conflict = opts.onConflict.split(',')
    this.ignore = !!opts.ignoreDuplicates
    return this
  }
  update(set: Row) {
    this.op = 'update'
    this.payload = [set]
    return this
  }
  delete() {
    this.op = 'delete'
    return this
  }
  eq(col: string, value: unknown) {
    this.filters.push((r) => r[col] === value)
    return this
  }
  is(col: string, value: null) {
    this.filters.push((r) => (r[col] ?? null) === value)
    return this
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push([col, opts?.ascending ?? true])
    return this
  }
  range(from: number, to: number) {
    this.window = [from, to]
    return this
  }
  limit(n: number) {
    this.window = [0, n - 1]
    return this
  }
  single() {
    this.one = 'single'
    return this
  }
  maybeSingle() {
    this.one = 'maybe'
    return this
  }

  private create(row: Row): Row {
    const now = new Date().toISOString()
    const made: Row = { id: uid(), created_at: now, ...row }
    if (this.table === 'imports') made.imported_at ??= now
    if (this.table === 'transactions') Object.assign(made, { pair_id: null, import_id: null, orig_amount: null, orig_currency: null, ...made })
    if (this.table === 'accounts') Object.assign(made, { last4: null, balance: null, balance_date: null, holder: null, ...made })
    if (this.table === 'members') Object.assign(made, { user_id: null, invite_code: null, ...made })
    db[this.table].push(made)
    return made
  }

  private run(): Row[] {
    const rows = db[this.table]
    const match = (r: Row) => this.filters.every((f) => f(r))
    switch (this.op) {
      case 'insert':
        return this.payload.map((r) => this.create(r))
      case 'upsert': {
        const key = (r: Row) => this.conflict.map((c) => String(r[c])).join('|')
        const have = new Map(rows.map((r) => [key(r), r]))
        const out: Row[] = []
        for (const r of this.payload) {
          const old = have.get(key(r))
          if (!old) {
            const made = this.create(r)
            have.set(key(made), made)
            out.push(made)
          } else if (!this.ignore) out.push(Object.assign(old, r))
        }
        return out
      }
      case 'update':
        return rows.filter(match).map((r) => Object.assign(r, this.payload[0]))
      case 'delete': {
        const gone = rows.filter(match)
        db[this.table] = rows.filter((r) => !match(r))
        return gone
      }
      default: {
        let out = rows.filter(match)
        for (const [col, asc] of [...this.orders].reverse())
          out = [...out].sort((a, b) => (a[col] === b[col] ? 0 : (a[col] as string) < (b[col] as string) === asc ? -1 : 1))
        return this.window ? out.slice(this.window[0], this.window[1] + 1) : out
      }
    }
  }

  then<A, B>(done?: ((v: { data: unknown; error: { message: string } | null }) => A | PromiseLike<A>) | null, failed?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return loaded
      .then(() => {
        const rows = this.run()
        if (this.op !== 'select') persist()
        // The app must not change stored rows by accident, so it gets copies.
        const copy = structuredClone(rows)
        if (this.one === 'single') return copy.length === 1 ? { data: copy[0], error: null } : fail('not found')
        if (this.one === 'maybe') return { data: copy[0] ?? null, error: null }
        return { data: copy, error: null }
      })
      .then(done, failed)
  }
}

// ---- server functions ----
const lower = (v: unknown) => String(v ?? '').toLowerCase()
const days = (iso: unknown) => Date.parse(`${iso}T00:00:00Z`) / 86400000

/** The same rules as the SQL function match_internal_transfers. */
function matchInternalTransfers(family: string): number {
  const holder = new Map(db.accounts.map((a) => [a.id, a.holder as string | null]))
  const txs = db.transactions.filter((t) => t.family_id === family)
  let n = 0
  const ins = txs.filter((t) => !t.pair_id && (t.amount as number) > 0 && (t.op_type === 'transfer' || t.op_type === 'topup'))
  for (const o of txs) {
    if (o.pair_id || (o.amount as number) >= 0 || o.op_type !== 'transfer') continue
    const ho = holder.get(o.account_id)
    const best = ins
      .filter((i) => {
        const hi = holder.get(i.account_id)
        return (
          !i.pair_id && i.account_id !== o.account_id && i.currency === o.currency && i.amount === -(o.amount as number) &&
          Math.abs(days(i.date) - days(o.date)) <= 3 && (!hi || lower(o.description) === lower(hi)) && (!ho || lower(i.description) === lower(ho))
        )
      })
      .sort((a, b) => Math.abs(days(a.date) - days(o.date)) - Math.abs(days(b.date) - days(o.date)))[0]
    if (!best) continue
    Object.assign(o, { kind: 'internal', category: null, pair_id: best.id })
    Object.assign(best, { kind: 'internal', category: null, pair_id: o.id })
    n++
  }
  for (const t of txs) {
    if (t.kind !== 'regular' || t.pair_id || (t.op_type !== 'transfer' && t.op_type !== 'topup')) continue
    const named = db.accounts.some((a) => a.family_id === family && a.id !== t.account_id && a.holder && lower(a.holder) === lower(t.description))
    if (named) {
      Object.assign(t, { kind: 'internal', category: null })
      n++
    }
  }
  return n
}

async function rpc(name: string, args: Record<string, unknown> = {}) {
  await loaded
  const mine = db.members.find((m) => m.user_id === USER)
  try {
    switch (name) {
      case 'create_family': {
        if (mine) return fail('already in a family')
        const fid = uid()
        db.families.push({ id: fid, name: args.p_name, currency: args.p_currency ?? 'KZT', country: 'KZ', lifestyle: args.p_lifestyle ?? [], concern: args.p_concern ?? null, created_at: new Date().toISOString() })
        ;(args.p_members as Row[]).forEach((m, i) =>
          db.members.push({ id: uid(), family_id: fid, user_id: i ? null : USER, invite_code: null, ...m, role: i ? m.role : 'self', color: m.color ?? 'sky', created_at: new Date(Date.now() + i).toISOString() }),
        )
        return { data: fid, error: null }
      }
      case 'reset_family':
        if (mine) for (const t of TABLES) db[t] = db[t].filter((r) => (t === 'families' ? r.id : r.family_id) !== mine.family_id)
        return { data: null, error: null }
      case 'match_internal_transfers':
        return { data: matchInternalTransfers(args.p_family as string), error: null }
      case 'create_invite':
      case 'join_family':
        return fail('Invites need the web version: this copy keeps its data in this browser only.')
      default:
        return fail(`unknown function ${name}`)
    }
  } finally {
    persist()
  }
}

// ---- sign-in: there is none here, the browser is the account ----
const none = async () => ({ data: { session }, error: null })
export const supabase = {
  from: (table: string) => new Query(table),
  rpc,
  auth: {
    getSession: none,
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: none,
    signInWithPassword: none,
    signUp: none,
    updateUser: none,
    resetPasswordForEmail: none,
  },
}
