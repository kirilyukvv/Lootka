import type { OpType } from './types'

export type Group = 'income' | 'mandatory' | 'flexible' | 'debt' | 'savings'

/** Category keys are stored on transactions; names live in i18n as `cat.<key>`. */
export const CATEGORIES: Record<string, Group> = {
  salary: 'income',
  other_income: 'income',
  transfers_in: 'income',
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
  transfers_out: 'flexible',
  other: 'flexible',
}

export const EXPENSE_CATEGORIES = Object.keys(CATEGORIES).filter((c) => CATEGORIES[c] !== 'income')
export const INCOME_CATEGORIES = Object.keys(CATEGORIES).filter((c) => CATEGORIES[c] === 'income')

/**
 * Built-in merchant rules, matched on the normalised merchant name, first match wins. The family's own rules win over these.
 * Nobody is asked to sort: what no rule knows becomes "other".
 */
const BUILT_IN: [RegExp, string][] = [
  [/зарплата|salary/, 'salary'],
  [/детск\w* сад|детские сады|kids|barberkids|detmir|детский мир|detskiy mir|toy|тоймарт|логопед|twinkl|preply|школ|school|плавательный клуб|marwin/, 'kids'],
  [/аптек|apteka|pharm|фарм|biosfera|клиник|klinika|clinic|medical|медикал|invivo|олимп|stom|dent|лор|гемотест|хеликс|helix|лаборатор|healme/, 'health'],
  [/yandex\.?\s?(go|taxi)|taxi|такси|яндекс go|uber|bolt\.eu|indrive|onay|jetsharing|qazaq oil|helios|sinooil|азс|gsm|для авто|парковк|parking/, 'transport'],
  [/wizz|air astana|flyarystan|lufthansa|booking|airbnb|aviata|scat|omio|hotel|hostel|airalo|nomad|esim|ajer|аэропорт|airport|consulate|globalblue/, 'travel'],
  [/beeline|kcell|tele2|activ|altel|kar-tel|алсеко|alseco|казахтелеком|telecom|платежи на kaspi|живая вода|alivewater/, 'utilities'],
  [/openai|chatgpt|cursor|anthropic|netflix|spotify|youtube|apple\.com|google|icloud|yandex\.?\s?plus|microsoft|xbox|xsplit|paypal|subscr/, 'subscriptions'],
  [/lavka|вкусвилл|vkusvill|столичн|stolichn|magnum|spar|arbuz|ryadom|small|gastronom|гастро|supermarket|супермаркет|клубника|galmart|metro|юбилейный|yubileyniy|airba ?fresh|даркстор|продукт|овощи|мясн|meat|рыбн|ярмарка|market|маркет|магазин на|albert heijn|fix.?price|holiday/, 'groceries'],
  [/yandex\.?\s?(eda|delivery)|кафе|cafe|coffee|кофе|starbucks|restor|restaur|ресторан|bistro|бистро|wolt|glovo|choco|catering|кейтеринг|burger|kfc|doner|pizza|пицц|pasta|sushi|суши|bar\b|бар\b|pub\b|grill|shawarma|gyros|tandyr|пельмен|бисквит|bakery|пекарн|tartine|drinkit|перекус|перекуc|perekucity|hardees|dodo|vanilla|fika|paul\b|navat|kaganat|lanzhou|food|eis|чаевые/, 'cafes'],
  [/золотое яблоко|zolotoe yabloko|goldapple|beauty|красот|barber|studio|aroma|дм алматы|dm almaty|miniso|kolgotki/, 'shopping'],
  [/ozon|temu|aliexpress|wildberries|zara|pull&bear|stradivarius|sinsay|gloria jeans|farfetch|h&m|lc waikiki|kaspi magazin|technodom|sulpak|mechta|мечта|meloman|sportmaster|спортмастер|kingfisher|лемана|homelove|home love|flo ?master|floмастер|dostyk plaza|достык плаза|mega|мега|shop/, 'shopping'],
  [/gym|fitness|кино|kino|cinema|kinopark|chaplin|ticketon|steam|playstation|shymbulak|шымбулак|прокат|ufc/, 'fun'],
  [/insurance|страхов/, 'other'],
  [/банкомат|atm/, 'cash'],
  [/комисси|обслуживание|перевыпуск/, 'fees'],
]

export function normaliseMerchant(s: string): string {
  return s.toLowerCase().replace(/["«»]/g, '').replace(/\s+/g, ' ').trim()
}

export function builtInCategory(merchant: string, opType: OpType, amount: number): string {
  if (opType === 'fee') return 'fees'
  if (opType === 'withdrawal') return 'cash'
  for (const [re, cat] of BUILT_IN) {
    if (!re.test(merchant)) continue
    if (CATEGORIES[cat] === 'income' ? amount > 0 : true) return cat
  }
  // Money to and from people is kept apart from shops and from salary.
  if (opType === 'transfer') return amount > 0 ? 'transfers_in' : 'transfers_out'
  if (opType === 'topup') return 'transfers_in'
  return amount > 0 ? 'other_income' : 'other'
}
