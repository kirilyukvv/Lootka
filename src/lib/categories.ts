import type { OpType } from './types'

export type Group = 'income' | 'mandatory' | 'flexible' | 'debt' | 'savings'

/** Category keys are stored on transactions; names live in i18n as `cat.<key>`. */
export const CATEGORIES: Record<string, Group> = {
  salary: 'income',
  other_income: 'income',
  groceries: 'mandatory',
  housing: 'mandatory',
  utilities: 'mandatory',
  health: 'mandatory',
  kids: 'mandatory',
  transport: 'mandatory',
  loan_payment: 'debt',
  savings: 'savings',
  cafes: 'flexible',
  shopping: 'flexible',
  subscriptions: 'flexible',
  fun: 'flexible',
  travel: 'flexible',
  gifts: 'flexible',
  family_support: 'flexible',
  fees: 'flexible',
  cash: 'flexible',
  other: 'flexible',
}

export const EXPENSE_CATEGORIES = Object.keys(CATEGORIES).filter((c) => CATEGORIES[c] !== 'income')
export const INCOME_CATEGORIES = Object.keys(CATEGORIES).filter((c) => CATEGORIES[c] === 'income')

/** Built-in merchant rules, matched on the normalised merchant name. The family's own rules win. */
const BUILT_IN: [RegExp, string][] = [
  [/зарплата|salary/, 'salary'],
  [/столичн|stolichn|magnum|spar|arbuz|ryadom|small|gastronom|supermarket|клубника|galmart|metro/, 'groceries'],
  [/yandex\.?go|яндекс go|uber|indrive|onay|qazaq oil|helios|sinooil|азс/, 'transport'],
  [/yandex\.?eda|кафе|cafe|coffee|starbucks|restoran|ресторан|wolt|glovo|chocofood|burger|kfc|doner/, 'cafes'],
  [/beeline|kcell|tele2|activ|altel|алсеко|alseco|казахтелеком|telecom/, 'utilities'],
  [/аптека|pharma|europharma|biosfera|клиника|clinic|invivo|олимп/, 'health'],
  [/ozon|temu|wildberries|zara|kaspi magazin|technodom|sulpak|mechta|h&m|lc waikiki/, 'shopping'],
  [/openai|chatgpt|cursor|netflix|spotify|youtube|apple\.com|google|icloud|yandex plus|subscr/, 'subscriptions'],
  [/wizz|air astana|flyarystan|booking|airbnb|aviata|scat/, 'travel'],
  [/gym|fitness|кино|kinopark|chaplin|steam|playstation/, 'fun'],
  [/банкомат|atm/, 'cash'],
]

export function normaliseMerchant(s: string): string {
  return s.toLowerCase().replace(/["«»]/g, '').replace(/\s+/g, ' ').trim()
}

export function builtInCategory(merchant: string, opType: OpType, amount: number): string | null {
  for (const [re, cat] of BUILT_IN) {
    if (!re.test(merchant)) continue
    if (CATEGORIES[cat] === 'income' ? amount > 0 : true) return cat
  }
  if (opType === 'fee') return 'fees'
  if (opType === 'withdrawal') return 'cash'
  return null
}
