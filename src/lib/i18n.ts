import { useSyncExternalStore } from 'react'

export type Lang = 'en' | 'ru'

// Every string exists in English and Russian: key -> [en, ru]. {name} marks a variable.
const S = {
  'app.tagline': ['Family money as a game', 'Семейные деньги как игра'],
  'auth.email': ['Email', 'Эл. почта'],
  'auth.password': ['Password', 'Пароль'],
  'auth.signIn': ['Sign in', 'Войти'],
  'auth.signUp': ['Create account', 'Создать аккаунт'],
  'auth.toSignUp': ['New here? Create an account', 'Впервые здесь? Создать аккаунт'],
  'auth.toSignIn': ['Have an account? Sign in', 'Уже есть аккаунт? Войти'],
  'auth.confirm': ['Check your email and open the link, then sign in here.', 'Откройте ссылку из письма, затем войдите здесь.'],
  'auth.forgot': ['Forgot password?', 'Забыли пароль?'],
  'auth.resetSend': ['Send reset link', 'Отправить ссылку'],
  'auth.resetSent': ['Check your email and open the link to set a new password.', 'Откройте ссылку из письма, чтобы задать новый пароль.'],
  'auth.newPassword': ['New password', 'Новый пароль'],
  'auth.passwordHint': ['At least 8 characters', 'Не меньше 8 символов'],
  'err.load': ['Could not load your data. Check your connection and try again.', 'Не удалось загрузить данные. Проверьте связь и попробуйте ещё раз.'],
  'common.retry': ['Try again', 'Повторить'],
  'err.generic': ['Could not save. Check your connection and try again.', 'Не удалось сохранить. Проверьте связь и попробуйте ещё раз.'],
  'err.login': ['Email or password is wrong.', 'Неверная почта или пароль.'],
  'err.invite': ['This code did not work. Ask for a new one.', 'Код не подошёл. Попросите новый.'],
  'common.next': ['Next', 'Дальше'],
  'common.back': ['Back', 'Назад'],
  'common.save': ['Save', 'Сохранить'],
  'common.cancel': ['Cancel', 'Отмена'],
  'common.add': ['Add', 'Добавить'],
  'common.done': ['Done', 'Готово'],
  'common.close': ['Close', 'Закрыть'],
  'common.remove': ['Remove', 'Удалить'],
  'ob.start': ['Start a new family', 'Создать семью'],
  'ob.haveCode': ['I have an invite code', 'У меня есть код приглашения'],
  'ob.code': ['Invite code', 'Код приглашения'],
  'ob.join': ['Join the family', 'Присоединиться'],
  'ob.you.title': ['Who are you?', 'Кто вы?'],
  'ob.family.title': ['Build your family', 'Соберите семью'],
  'ob.family.add': ['Add a family member', 'Добавить члена семьи'],
  'ob.life.title': ['The life you want', 'Жизнь, которую вы хотите'],
  'ob.life.sub': ['Pick up to three.', 'Выберите до трёх.'],
  'ob.concern.title': ['What bothers you most?', 'Что беспокоит больше всего?'],
  'ob.finish': ['Start the game', 'Начать игру'],
  'life.no_debt': ['Calm life without debt', 'Спокойная жизнь без долгов'],
  'life.travel': ['Travel', 'Путешествия'],
  'life.home': ['Own home', 'Своё жильё'],
  'life.education': ["Children's education", 'Образование детей'],
  'life.pension': ['Comfortable pension', 'Достойная пенсия'],
  'life.parents': ['Support for parents', 'Помощь родителям'],
  'concern.disappears': ['Money disappears', 'Деньги исчезают'],
  'concern.debt': ['Debt', 'Долги'],
  'concern.cant_save': ['Cannot save', 'Не получается копить'],
  'concern.big_expense': ['A big expense is coming', 'Впереди крупная трата'],
  'member.name': ['Name', 'Имя'],
  'member.birthYear': ['Birth year', 'Год рождения'],
  'member.role': ['Role', 'Роль'],
  'member.age': ['Age', 'Возраст'],
  'member.gender': ['Gender', 'Пол'],
  'member.gender.m': ['M', 'М'],
  'member.gender.f': ['F', 'Ж'],
  'member.prev': ['Previous hero', 'Предыдущий герой'],
  'member.next': ['Next hero', 'Следующий герой'],
  'role.self': ['Me', 'Я'],
  'role.partner': ['Partner', 'Партнёр'],
  'role.child': ['Child', 'Ребёнок'],
  'role.parent': ['Parent', 'Родитель'],
  'char.man': ['Man', 'Мужчина'],
  'char.woman': ['Woman', 'Женщина'],
  'char.boy': ['Boy', 'Мальчик'],
  'char.girl': ['Girl', 'Девочка'],
  'char.grandpa': ['Grandpa', 'Дедушка'],
  'char.grandma': ['Grandma', 'Бабушка'],
  'nav.home': ['Home', 'Главная'],
  'nav.money': ['Money', 'Деньги'],
  'nav.quests': ['Quests', 'Квесты'],
  'nav.family': ['Family', 'Семья'],
  'home.empty': ['Bring in your first statement and I will draw your money map.', 'Загрузите первую выписку, и я нарисую карту ваших денег.'],
  'home.balance': ['On your accounts', 'На счетах'],
  'home.free': ['{amount} free this month after the must-pays.', 'После обязательных трат в этом месяце свободно {amount}.'],
  'home.over': ['Must-pays are {amount} above income this month. Let us look at it together.', 'Обязательные траты в этом месяце на {amount} больше дохода. Посмотрим вместе.'],
  'map.title': ['Money map', 'Карта денег'],
  'map.income': ['Income', 'Доход'],
  'map.mandatory': ['Must-pays', 'Обязательные'],
  'map.flexible': ['Flexible', 'Гибкие'],
  'map.debt': ['Debt payments', 'Платежи по долгам'],
  'map.savings': ['Savings', 'Накопления'],
  'map.free': ['Free money', 'Свободные деньги'],
  'map.freeHint': ['Income minus must-pays and debt payments', 'Доход минус обязательные траты и платежи по долгам'],
  'map.internal': ['Moved inside the family', 'Переводы внутри семьи'],
  'map.otherCurrency': ['{n} in other currencies are not in the totals yet.', 'Операции в другой валюте ({n}) пока не входят в итоги.'],
  'time.title': ['Coming up', 'Впереди'],
  'time.school': ['{name} starts school', '{name} идёт в школу'],
  'time.university': ['{name} finishes school', '{name} заканчивает школу'],
  'time.pension': ['{name} reaches pension age', '{name} выходит на пенсию'],
  'time.inYears': ['in {n} y', 'через {n} г.'],
  'time.thisYear': ['this year', 'в этом году'],
  'time.empty': ['Add birth years in Family to see what is coming.', 'Укажите годы рождения в разделе «Семья», чтобы увидеть, что впереди.'],
  'money.import': ['Import statement', 'Загрузить выписку'],
  'money.add': ['Add by hand', 'Добавить вручную'],
  'money.empty': ['Nothing here for this month yet.', 'За этот месяц пока ничего нет.'],
  'money.internal': ['Inside the family', 'Внутри семьи'],
  'money.unsorted': ['Not sorted', 'Не разобрано'],
  'tx.expense': ['Expense', 'Расход'],
  'tx.income': ['Income', 'Доход'],
  'tx.amount': ['Amount', 'Сумма'],
  'tx.date': ['Date', 'Дата'],
  'tx.what': ['What for', 'На что'],
  'tx.category': ['Category', 'Категория'],
  'tx.account': ['Account', 'Счёт'],
  'tx.addExpense': ['Add expense', 'Добавить расход'],
  'tx.addIncome': ['Add income', 'Добавить доход'],
  'tx.removeTitle': ['Remove this entry?', 'Удалить эту запись?'],
  'tx.applyAll': ['Also applies to other entries from {name}.', 'Применится и к другим операциям «{name}».'],
  'sort.q.out': ['What was this?', 'Что это было?'],
  'sort.q.in': ['Where did this come from?', 'Откуда это?'],
  'sort.family': ['From someone in the family', 'От кого-то из семьи'],
  'sort.familyOut': ['To someone in the family', 'Кому-то из семьи'],
  'imp.title': ['Import a statement', 'Загрузка выписки'],
  'imp.how': ['Download a PDF statement in the Kaspi or Halyk app, then pick it here. The file stays on your phone; only the rows are saved.', 'Скачайте выписку в PDF в приложении Kaspi или Halyk и выберите её здесь. Файл остаётся на телефоне, сохраняются только операции.'],
  'imp.pick': ['Pick a PDF', 'Выбрать PDF'],
  'imp.reading': ['Reading the statement…', 'Читаю выписку…'],
  'imp.found': ['{bank} ·{last4}, {n} rows', '{bank} ·{last4}, операций: {n}'],
  'imp.owner': ['Whose account is it?', 'Чей это счёт?'],
  'imp.save': ['Save rows', 'Сохранить операции'],
  'imp.result': ['{new} new, {skipped} already here.', 'Новых: {new}, уже было: {skipped}.'],
  'imp.repeat': ['You have already imported this statement.', 'Эта выписка уже загружена.'],
  'imp.matched': ['{n} transfers inside the family found.', 'Найдено переводов внутри семьи: {n}.'],
  'imp.unknown': ['I do not know this file yet. Kaspi Gold and Halyk PDF statements work for now.', 'Пока не знаю такой файл. Сейчас работают PDF-выписки Kaspi Gold и Halyk.'],
  'imp.mismatch': ['This statement looks different, we are on it. Nothing was saved.', 'Эта выписка выглядит иначе, уже разбираемся. Ничего не сохранено.'],
  'quest.title': ['Once', 'Один раз'],
  'quest.blind': ['Blind periods: no statement covers these days', 'Слепые зоны: за эти дни нет выписок'],
  'quest.blind.today': ['today', 'сегодня'],
  'quest.weekly': ['Every week', 'Каждую неделю'],
  'quest.week.t': ['Weekly upload', 'Выписка недели'],
  'quest.week.d': ["Bring in a statement that covers the last 7 days. Any day works, and one missed week is forgiven.", 'Загрузите выписку, в которой есть последние 7 дней. В любой день, один пропуск прощается.'],
  'quest.week.streak': ['weeks', 'нед.'],
  'quest.history.t': ['Bring in your history', 'Загрузить историю'],
  'quest.history.d': ['Add statements for as many years as you can. One year is bronze, three is silver, five is gold.', 'Добавьте выписки за столько лет, сколько сможете. Год — бронза, три — серебро, пять — золото.'],
  'quest.history.have': ['{n} months added', 'Добавлено месяцев: {n}'],
  'quest.history.next': ['{n} more to {tier}', 'ещё {n} до уровня «{tier}»'],
  'quest.tier.1': ['Bronze', 'Бронза'],
  'quest.tier.2': ['Silver', 'Серебро'],
  'quest.tier.3': ['Gold', 'Золото'],
  'quest.done': ['Done', 'Готово'],
  'quest.next': ['More quests arrive as the map fills in.', 'Новые квесты появятся, когда карта заполнится.'],
  'quest.free.t': ['Name the free money', 'Назвать свободные деньги'],
  'quest.free.d': ['Check the must-pays on the money map and confirm the free money figure.', 'Проверьте обязательные траты на карте денег и подтвердите сумму свободных денег.'],
  'quest.free.confirm': ['Looks right', 'Всё верно'],
  'quest.council.t': ['Family council', 'Семейный совет'],
  'quest.council.d': ['Invite your partner so you both see the same map.', 'Пригласите партнёра, чтобы видеть одну карту.'],
  'fam.members': ['Family', 'Семья'],
  'fam.accounts': ['Accounts', 'Счета'],
  'fam.noAccounts': ['Accounts appear after the first import.', 'Счета появятся после первой загрузки.'],
  'fam.invite': ['Invite', 'Пригласить'],
  'fam.inviteCode': ['Send this code. It works once.', 'Отправьте этот код. Он одноразовый.'],
  'fam.send': ['Send code', 'Отправить код'],
  'fam.inApp': ['In Lootka', 'В Lootka'],
  'fam.you': ['You', 'Вы'],
  'fam.language': ['Language', 'Язык'],
  'fam.signOut': ['Sign out', 'Выйти'],
  'fam.reset': ['Start over', 'Начать заново'],
  'fam.reset.text': [
    'This deletes the family, its accounts and every transaction, for everyone in it. It cannot be undone.',
    'Это удалит семью, счета и все операции у всех участников. Отменить нельзя.',
  ],
  'fam.reset.confirm': ['Delete everything', 'Удалить всё'],
  'fam.cash': ['Cash', 'Наличные'],
  'cat.salary': ['Salary', 'Зарплата'],
  'cat.transfers_in': ['From people', 'Переводы от людей'],
  'cat.other_income': ['Other income', 'Другой доход'],
  'cat.groceries': ['Groceries', 'Продукты'],
  'cat.housing': ['Housing', 'Жильё'],
  'cat.utilities': ['Utilities and phone', 'Коммуналка и связь'],
  'cat.health': ['Health', 'Здоровье'],
  'cat.kids': ['Kids and school', 'Дети и школа'],
  'cat.transport': ['Transport', 'Транспорт'],
  'cat.loan_payment': ['Loan payment', 'Платёж по кредиту'],
  'cat.savings': ['Savings', 'Накопления'],
  'cat.cafes': ['Cafes', 'Кафе'],
  'cat.shopping': ['Shopping', 'Покупки'],
  'cat.subscriptions': ['Subscriptions', 'Подписки'],
  'cat.fun': ['Fun', 'Развлечения'],
  'cat.travel': ['Travel', 'Путешествия'],
  'cat.gifts': ['Gifts', 'Подарки'],
  'cat.family_support': ['Family support', 'Помощь родным'],
  'cat.fees': ['Bank fees', 'Комиссии'],
  'cat.transfers_out': ['To people', 'Переводы людям'],
  'cat.cash': ['Cash', 'Наличные'],
  'cat.other': ['Other', 'Другое'],
} satisfies Record<string, [string, string]>

export type Key = keyof typeof S

let lang: Lang = (localStorage.getItem('lang') as Lang) ?? (navigator.language.startsWith('ru') ? 'ru' : 'en')
const listeners = new Set<() => void>()
document.documentElement.lang = lang

export function setLang(l: Lang) {
  lang = l
  localStorage.setItem('lang', l)
  document.documentElement.lang = l
  listeners.forEach((f) => f())
}

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return S[key][lang === 'ru' ? 1 : 0].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
}

/** Re-renders the component when the language changes. */
export function useLang(): Lang {
  return useSyncExternalStore(
    (f) => (listeners.add(f), () => listeners.delete(f)),
    () => lang,
  )
}

export function monthName(month: string): string {
  const s = new Date(`${month}-15`).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1).replace(' г.', '')
}

/** "29 Nov 2026" */
export function shortDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dayName(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', weekday: 'short' })
}
