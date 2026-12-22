export type Role = 'self' | 'partner' | 'child' | 'parent'
export type Character = 'man' | 'woman' | 'boy' | 'girl' | 'grandpa' | 'grandma'
export type MemberColor = 'sky' | 'coral' | 'mint' | 'lilac' | 'sand'
export type OpType = 'purchase' | 'transfer' | 'topup' | 'withdrawal' | 'fee' | 'other'
export type Kind = 'regular' | 'internal'

export interface Family {
  id: string
  name: string
  currency: string
  country: string
  lifestyle: string[]
  concern: string | null
}

export interface Member {
  id: string
  family_id: string
  user_id: string | null
  name: string
  birth_year: number | null
  role: Role
  character: Character
  color: MemberColor
  invite_code: string | null
}

export interface Account {
  id: string
  family_id: string
  member_id: string | null
  name: string
  bank: string
  type: 'card' | 'deposit' | 'loan' | 'cash'
  currency: string
  last4: string | null
  balance: number | null
  holder: string | null
  balance_date: string | null
}

export interface Tx {
  id: string
  family_id: string
  account_id: string
  import_id: string | null
  date: string // YYYY-MM-DD
  amount: number
  currency: string
  orig_amount: number | null
  orig_currency: string | null
  description: string
  merchant: string
  op_type: OpType
  category: string | null
  kind: Kind
  pair_id: string | null
  source: 'import' | 'manual' | 'feed'
  fingerprint: string
}

export interface Rule {
  id: string
  family_id: string
  merchant: string
  category: string | null
  kind: Kind
}

export interface NewMember {
  name: string
  birth_year: number | null
  role: Role
  character: Character
  color: MemberColor
}
