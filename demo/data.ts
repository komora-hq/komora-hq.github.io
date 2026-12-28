/**
 * Made-up people, communities and things for the demo. Based on the sample data that the Komora
 * server can create (backend/src/komora/sample_data/things.py), with names in both languages.
 *
 * Everything is kept in memory: it starts again from here whenever the page is reloaded.
 */
import type { LoanStatus, PhotoInfo, Role } from '../api/schema'

export type Lang = 'en' | 'uk'

/** A text in both languages, or one that someone typed during the visit. */
export type Text = string | { en: string; uk: string }

export const tr = (text: Text, lang: Lang) => (typeof text === 'string' ? text : text[lang])

// Days and times are counted from the moment the page opened.

export const toDay = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')

export function dayFromToday(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toDay(date)
}

export const today = () => dayFromToday(0)

export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()

const uid = (kind: string, n: number) =>
  `0194e5a0-${kind}-7000-8000-${String(n).padStart(12, '0')}`

export const newId = () => crypto.randomUUID()

// Categories, in the order the server gives them, with the words it uses to suggest one.

export type CategoryKind = 'thing' | 'help'

export const CATEGORIES: { id: string; en: string; uk: string; hints: string; kind?: CategoryKind }[] = [
  { id: 'tools', en: 'Tools', uk: 'Інструменти', hints: 'drill saw ladder hammer screwdriver дриль пилка драбина ремонт молоток шуруповерт' },
  { id: 'garden', en: 'Garden', uk: 'Сад і город', hints: 'lawn mower shovel hose rake газонокосарка лопата полив граблі шланг' },
  { id: 'kitchen', en: 'Kitchen', uk: 'Кухня', hints: 'blender pot pan baking mixer kettle блендер посуд каструля сковорідка випічка міксер чайник' },
  { id: 'cleaning', en: 'Cleaning', uk: 'Прибирання', hints: 'vacuum cleaner steam washer пилосос миття мийка відпарювач' },
  { id: 'home', en: 'Furniture and home', uk: 'Меблі та дім', hints: 'folding bed chair chairs heater iron table lamp розкладне ліжко стілець стільці обігрівач праска стіл лампа' },
  { id: 'power', en: 'Power and light', uk: 'Живлення та світло', hints: 'generator power station bank lamp torch генератор зарядна станція павербанк ліхтар' },
  { id: 'electronics', en: 'Electronics', uk: 'Електроніка', hints: 'projector camera laptop cable monitor speaker проєктор проектор фотоапарат ноутбук кабель монітор колонка' },
  { id: 'outdoors', en: 'Camping and travel', uk: 'Туризм і подорожі', hints: 'tent sleeping bag suitcase backpack намет палатка спальник валіза рюкзак' },
  { id: 'sport', en: 'Sport', uk: 'Спорт', hints: 'skis ball racket weights bike скейт лижі мяч ракетка гантелі' },
  { id: 'vehicles', en: 'Bikes and cars', uk: 'Велосипеди й авто', hints: 'bicycle bike pump roof rack car велосипед насос багажник авто' },
  { id: 'moving', en: 'Moving and carrying', uk: 'Перевезення', hints: 'trailer hand truck pallets crates straps roof box moving boxes причіп візок піддони ящики стяжки автобокс коробки переїзд' },
  { id: 'children', en: 'For children', uk: 'Дітям', hints: 'pushchair cot car seat toys stroller коляска ліжечко автокрісло іграшки' },
  { id: 'games', en: 'Games', uk: 'Ігри', hints: 'board game games puzzle chess настільна гра ігри пазли шахи' },
  { id: 'books', en: 'Books', uk: 'Книжки', hints: 'book novel textbook guide книжка книга роман підручник путівник' },
  { id: 'music', en: 'Music', uk: 'Музика', hints: 'guitar keyboard microphone piano гітара синтезатор мікрофон піаніно' },
  { id: 'party', en: 'Events and parties', uk: 'Свята й події', hints: 'costume decorations dress suit grill banner костюм прикраси святковий одяг сукня мангал ролап' },
  { id: 'health', en: 'Health', uk: "Здоров'я", hints: 'crutches wheelchair inhaler милиці візок інгалятор' },
  { id: 'pets', en: 'Pets', uk: 'Тваринам', hints: 'pet carrier leash cage cat dog переноска повідець клітка кіт собака' },
  { id: 'skills', kind: 'help', en: 'Skills and know-how', uk: 'Поради й навички', hints: 'bike care gardening cooking preserving repairs plants догляд город рецепти консервація ремонт рослини' },
  { id: 'digital', kind: 'help', en: 'Digital help', uk: 'Цифрова допомога', hints: 'phone computer smartphone banking online safety смартфон комп’ютер банкінг кібергігієна налаштувати' },
  { id: 'lessons', kind: 'help', en: 'Lessons', uk: 'Навчання', hints: 'language practice music lessons training photography video drawing lesson мовна практика уроки музики тренувань фотографія монтаж малювання урок' },
  { id: 'recommendations', kind: 'help', en: 'Recommendations', uk: 'Рекомендації', hints: 'craftsmen services babysitter renting documents майстри сервіси няні оренда документи' },
  { id: 'together', kind: 'help', en: 'Doing things together', uk: 'Разом', hints: 'club running partner hikes workshops volunteering клуби біг походи майстер-класи волонтерство' },
  { id: 'advice', kind: 'help', en: 'Professional advice', uk: 'Консультації', hints: 'finance law tax taxes procurement consultation фінанси право податки закупівлі консультація' },
  { id: 'other', en: 'Other', uk: 'Інше', hints: '' },
]

// People. The visitor is Olena, who runs this Komora and is in the most loans.

export interface DemoContacts {
  phone: string
  telegram: string
  whatsapp: string
}

export interface DemoPerson {
  id: string
  name: Text
  email: string
  onLeaderboard: boolean
  /** Made up: 555 numbers, and usernames ending in _demo. */
  contacts: DemoContacts
}

const person = (
  n: number,
  en: string,
  uk: string,
  email: string,
  contacts: Partial<DemoContacts>,
  onLeaderboard = true,
): DemoPerson => ({
  id: uid('e000', n),
  name: { en, uk },
  email,
  onLeaderboard,
  contacts: { phone: '', telegram: '', whatsapp: '', ...contacts },
})

export const PEOPLE = {
  olena: person(1, 'Olena Koval', 'Олена Коваль', 'olena@example.org', {
    telegram: 'olena_koval_demo',
    phone: '+380 55 555 01 01',
  }),
  taras: person(2, 'Taras Bondar', 'Тарас Бондар', 'taras@example.org', { phone: '+380 55 555 01 02' }),
  iryna: person(3, 'Iryna Melnyk', 'Ірина Мельник', 'iryna@example.org', { whatsapp: '+380 55 555 01 03' }),
  emma: person(4, 'Emma Wilson', 'Емма Вілсон', 'emma@example.org', {
    phone: '+44 20 5555 0104',
    telegram: 'emma_wilson_demo',
  }),
  andrii: person(5, 'Andrii Shevchuk', 'Андрій Шевчук', 'andrii@example.org', { phone: '+380 55 555 01 05' }, false),
  sofiia: person(6, 'Sofiia Tkachenko', 'Софія Ткаченко', 'sofiia@example.org', {
    telegram: 'sofiia_tkachenko_demo',
    whatsapp: '+380 55 555 01 06',
  }),
} satisfies Record<string, DemoPerson>

export type PersonKey = keyof typeof PEOPLE
export const ME: PersonKey = 'olena'

export interface DemoSettings {
  emailLoans: boolean
  emailRequests: boolean
  telegram: 'connected' | 'not_connected'
  telegramLoans: boolean
  telegramRequests: boolean
  onLeaderboard: boolean
}

export const mySettings = (): DemoSettings => ({
  emailLoans: true,
  emailRequests: true,
  telegram: 'not_connected',
  telegramLoans: true,
  telegramRequests: false,
  onLeaderboard: true,
})

// Communities.

export interface DemoMember {
  person: PersonKey
  role: Role
  joinedAt: string
}

export interface DemoCommunity {
  slug: string
  name: Text
  members: DemoMember[]
}

const member = (who: PersonKey, role: Role, daysAgo: number): DemoMember => ({
  person: who,
  role,
  joinedAt: hoursAgo(daysAgo * 24),
})

export const communities = (): DemoCommunity[] => [
  {
    slug: 'sadova-12',
    name: { en: '12 Sadova Street', uk: 'Садова, 12' },
    members: [
      member('olena', 'owner', 210),
      member('taras', 'member', 205),
      member('iryna', 'admin', 204),
      member('emma', 'member', 150),
      member('andrii', 'member', 120),
      member('sofiia', 'member', 40),
    ],
  },
  {
    slug: 'the-office',
    name: { en: 'The office', uk: 'Офіс' },
    members: [member('emma', 'owner', 180), member('olena', 'member', 178), member('iryna', 'member', 90)],
  },
  {
    // Olena is not in it yet: /join/book-club lets the visitor try an invite.
    slug: 'book-club',
    name: { en: 'Book club', uk: 'Книжковий клуб' },
    members: [member('sofiia', 'owner', 60), member('andrii', 'member', 55)],
  },
]

export const HOME = 'sadova-12'
export const WORK = 'the-office'
export const BOOK_CLUB = 'book-club'

export interface DemoInvite {
  id: string
  community: string
  token: string
  expiresAt: string | null
  joinedCount: number
  revoked: boolean
}

export const invites = (): DemoInvite[] => [
  {
    id: uid('a100', 1),
    community: HOME,
    token: 'sadova-neighbours',
    expiresAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    joinedCount: 2,
    revoked: false,
  },
  {
    id: uid('a100', 2),
    community: BOOK_CLUB,
    token: 'book-club',
    expiresAt: null,
    joinedCount: 1,
    revoked: false,
  },
]

// Photos. The sample photos are served from /demo-photos/, uploads from the browser's memory.

export const PHOTO_FILES: Record<string, string> = {}

function samplePhoto(n: number, file: string): PhotoInfo {
  const id = uid('d000', n)
  PHOTO_FILES[id] = `/demo-photos/${file}.webp`
  return { id, width: 1200, height: 1200 }
}

const PHOTOS = {
  ladder: samplePhoto(1, 'ladder'),
  drill: samplePhoto(2, 'drill'),
  tent: samplePhoto(3, 'tent'),
  projector: samplePhoto(4, 'projector'),
  guitar: samplePhoto(5, 'guitar'),
  sewing: samplePhoto(6, 'sewing-machine'),
  suitcase: samplePhoto(7, 'suitcase'),
  boardGame: samplePhoto(8, 'board-game'),
}

// Things.

export interface DemoSuggestion {
  id: string
  owner: PersonKey
  item: string | null
  photos: string[]
  title: string
  description: string
  categoryId: string
  createdAt: string
  reportedAt: string | null
  wrong: string[]
  comment: string
}

export interface DemoItem {
  id: string
  owner: PersonKey
  categoryId: string
  title: Text
  otherNames: string
  /** What it is good for, which the search by meaning compares with. */
  uses: string
  description: Text
  photos: PhotoInfo[]
  communities: string[]
  createdAt: string
  deleted: boolean
}

interface Thing {
  key: string
  owner: PersonKey
  category: string
  title: Text
  otherNames: string
  uses: string
  description?: Text
  photo?: PhotoInfo
  in?: string[]
  /** When it was added, if not in the order of the list. */
  hoursAgo?: number
}

const THINGS: Thing[] = [
  // Newest first.
  {
    key: 'ladder',
    owner: 'olena',
    category: 'tools',
    title: { uk: 'Драбина, 3 м', en: 'Ladder, 3 m' },
    otherNames: "стрем'янка, сходи, ladder, stepladder",
    uses: 'дістати до стелі; замінити лампочку; зібрати яблука; reach the ceiling; change a light bulb; pick apples',
    description: {
      uk: 'Алюмінієва, розкладна, вісім сходинок. Забирати після 18:00.',
      en: 'Aluminium, folding, eight steps. Pick it up after 6 pm.',
    },
    photo: PHOTOS.ladder,
    in: [HOME, WORK],
  },
  {
    key: 'drill',
    owner: 'taras',
    category: 'tools',
    title: { uk: 'Дриль-шуруповерт', en: 'Cordless drill' },
    otherNames: 'шурупокрут, дриль, cordless drill, screwdriver',
    uses: 'просвердлити дірку; повісити полицю; зібрати меблі; drill a hole; put up a shelf; assemble furniture',
    description: {
      uk: 'Два акумулятори й набір біт. Для дерева та гіпсокартону, бетон не бере.',
      en: 'Two batteries and a set of bits. For wood and plasterboard, not for concrete.',
    },
    photo: PHOTOS.drill,
  },
  {
    key: 'tent',
    owner: 'olena',
    category: 'outdoors',
    title: { uk: 'Намет на трьох', en: 'Tent for three' },
    otherNames: 'палатка, tent',
    uses: 'переночувати в лісі; піти в похід; sleep in the forest; go camping',
    description: {
      uk: 'Важить 3,5 кг, ставиться за десять хвилин.',
      en: 'Weighs 3.5 kg and goes up in ten minutes.',
    },
    photo: PHOTOS.tent,
    in: [HOME, WORK],
  },
  {
    key: 'projector',
    owner: 'iryna',
    category: 'electronics',
    title: { uk: 'Проєктор', en: 'Projector' },
    otherNames: 'projector, beamer, проектор',
    uses: 'подивитися кіно; показати презентацію; watch a film; show slides',
    description: {
      uk: 'Full HD. Кабель HDMI і пульт у коробці.',
      en: 'Full HD. The HDMI cable and the remote are in the box.',
    },
    photo: PHOTOS.projector,
    in: [HOME, WORK],
  },
  {
    key: 'guitar',
    owner: 'emma',
    category: 'music',
    title: { en: 'Acoustic guitar', uk: 'Акустична гітара' },
    otherNames: 'гітара, акустична гітара, guitar',
    uses: 'play at a party; learn to play; грати на вечірці; навчитися грати',
    description: {
      en: 'With a soft case and spare strings.',
      uk: "З м'яким чохлом і запасними струнами.",
    },
    photo: PHOTOS.guitar,
  },
  {
    key: 'sewing',
    owner: 'olena',
    category: 'home',
    title: { uk: 'Швейна машинка', en: 'Sewing machine' },
    otherNames: 'машинка для шиття, sewing machine',
    uses: 'підшити штори; вкоротити джинси; shorten curtains; mend clothes',
    description: {
      uk: 'Шиє навіть джинс. Голки й нитки додам.',
      en: "It sews even denim. I'll add needles and thread.",
    },
    photo: PHOTOS.sewing,
  },
  {
    key: 'suitcase',
    owner: 'taras',
    category: 'outdoors',
    title: { uk: 'Велика валіза', en: 'Large suitcase' },
    otherNames: 'чемодан, suitcase, luggage',
    uses: 'поїхати у відпустку; скласти одяг; go on holiday; pack clothes',
    description: { uk: '90 літрів, на колесах.', en: '90 litres, on wheels.' },
    photo: PHOTOS.suitcase,
  },
  {
    key: 'boardGame',
    owner: 'emma',
    category: 'games',
    title: { en: 'Board game for four', uk: 'Настільна гра на чотирьох' },
    otherNames: 'настільна гра, настілка, board game',
    uses: 'evening with friends; family weekend; вечір із друзями; вихідні з родиною',
    description: {
      en: 'Takes about an hour. All the pieces are there, I counted.',
      uk: 'Гра триває близько години. Усі фішки на місці, я перерахувала.',
    },
    photo: PHOTOS.boardGame,
    in: [HOME, WORK],
  },
  {
    key: 'monitor',
    owner: 'emma',
    category: 'electronics',
    title: { en: 'Spare monitor, 27 inch', uk: 'Запасний монітор, 27 дюймів' },
    otherNames: 'монітор, екран, monitor, screen, display',
    uses: 'second screen at the desk; work from home; другий екран; працювати з дому',
    description: {
      en: 'For a second screen at your desk. The cable is included.',
      uk: 'Для другого екрана на столі. Кабель додається.',
    },
    in: [WORK],
  },
  {
    key: 'generator',
    owner: 'taras',
    category: 'power',
    title: { uk: 'Генератор, 2,8 кВт', en: 'Generator, 2.8 kW' },
    otherNames: 'електрогенератор, generator, power generator',
    uses: 'світло без електрики; зарядити техніку; light during a blackout; charge devices',
    description: { uk: 'Бензиновий. Вмикати лише надворі.', en: 'Runs on petrol. Only use it outdoors.' },
  },
  {
    key: 'costume',
    owner: 'iryna',
    category: 'party',
    title: { uk: 'Костюм Миколая', en: 'Saint Nicholas costume' },
    otherNames: 'костюм Санти, Saint Nicholas costume, Santa costume',
    uses: 'привітати дітей; свято в садочку; surprise the children; school party',
    description: { uk: 'Розмір L. З бородою і мішком.', en: 'Size L. With a beard and a sack.' },
  },
  {
    key: 'raclette',
    owner: 'emma',
    category: 'kitchen',
    title: { en: 'Raclette grill', uk: 'Раклетниця' },
    otherNames: 'раклетниця, раклет, raclette',
    uses: 'cheese dinner; feed many guests; сирна вечеря; пригостити гостей',
    description: {
      en: 'For eight people. The small pans are in the box.',
      uk: 'На вісім людей. Маленькі сковорідки в коробці.',
    },
  },
  {
    key: 'washer',
    owner: 'taras',
    category: 'cleaning',
    title: { uk: 'Мийка високого тиску', en: 'Pressure washer' },
    otherNames: 'мінімийка, pressure washer',
    uses: 'помити машину; помити балкон; wash the car; clean the balcony',
  },
  {
    key: 'carSeat',
    owner: 'iryna',
    category: 'children',
    title: { uk: 'Дитяче автокрісло', en: 'Child car seat' },
    otherNames: 'car seat, child seat, автокрісло',
    uses: 'перевезти дитину в машині; take a child by car',
    description: { uk: 'Від 9 до 18 кг.', en: 'For children from 9 to 18 kg.' },
  },
  {
    key: 'pot',
    owner: 'olena',
    category: 'kitchen',
    title: { uk: 'Велика каструля, 10 л', en: 'Large pot, 10 l' },
    otherNames: 'баняк, stockpot, large pot',
    uses: 'борщ на велику компанію; зварити варення; cook for many people; make jam',
  },
  {
    key: 'roofRack',
    owner: 'taras',
    category: 'vehicles',
    title: { uk: 'Багажник на дах', en: 'Roof rack' },
    otherNames: 'roof rack, багажник',
    uses: 'перевезти лижі; перевезти довгі речі; carry skis; carry long things',
    description: { uk: 'На рейлінги, до 75 кг.', en: 'Fits roof rails, up to 75 kg.' },
  },
  {
    key: 'carrier',
    owner: 'iryna',
    category: 'pets',
    title: { uk: 'Переноска для кота', en: 'Cat carrier' },
    otherNames: 'cat carrier, pet carrier, переноска',
    uses: 'відвезти кота до ветеринара; take the cat to the vet',
  },
  {
    key: 'badminton',
    owner: 'emma',
    category: 'sport',
    title: { en: 'Badminton set', uk: 'Набір для бадмінтону' },
    otherNames: 'бадмінтон, ракетки, badminton, rackets',
    uses: "play in the park; get some exercise; пограти в парку; розім'ятися",
    description: {
      en: 'Four rackets, a net and some shuttlecocks.',
      uk: 'Чотири ракетки, сітка й воланчики.',
    },
    in: [HOME, WORK],
  },
  {
    key: 'shovel',
    owner: 'iryna',
    category: 'garden',
    title: { uk: 'Лопата для снігу', en: 'Snow shovel' },
    otherNames: 'snow shovel, лопата',
    uses: 'прибрати сніг; відкопати машину; clear the snow; dig out the car',
  },
  {
    key: 'crutches',
    owner: 'emma',
    category: 'health',
    title: { en: 'Crutches', uk: 'Милиці' },
    otherNames: 'милиці, crutches',
    uses: 'walk with a broken leg; ходити зі зламаною ногою',
    description: {
      en: 'Adjustable, for people between 1.50 and 1.90 m.',
      uk: 'Регулюються, на зріст від 1,50 до 1,90 м.',
    },
  },
  {
    key: 'phrasebook',
    owner: 'olena',
    category: 'books',
    title: { uk: 'Англійська для подорожей', en: 'English for travellers' },
    otherNames: 'розмовник, English phrasebook',
    uses: 'вивчити англійську; поїхати за кордон; learn English; travel abroad',
  },
  {
    key: 'stories',
    owner: 'sofiia',
    category: 'books',
    title: { uk: 'Збірка оповідань', en: 'A book of short stories' },
    otherNames: 'книжка, оповідання, book, stories',
    uses: 'почитати ввечері; книжковий клуб; read in the evening; book club',
    in: [BOOK_CLUB],
  },
  {
    key: 'lamp',
    owner: 'andrii',
    category: 'home',
    title: { uk: 'Лампа для читання', en: 'Reading lamp' },
    otherNames: 'лампа, торшер, lamp',
    uses: 'читати вночі; світло біля крісла; read at night; light by the armchair',
    in: [BOOK_CLUB],
  },
  // Help, which people offer rather than lend.
  {
    key: 'englishPractice',
    owner: 'emma',
    category: 'lessons',
    title: { en: 'English conversation practice', uk: 'Розмовна англійська' },
    otherNames: 'англійська, english, speaking, розмовна практика',
    uses: 'практикувати англійську; підготуватися до співбесіди; practise English; prepare for an interview',
    description: {
      en: 'An hour a week over coffee, any level. I am a native speaker, not a teacher, so it is relaxed.',
      uk: 'Година на тиждень за кавою, будь-який рівень. Я носійка мови, а не вчителька, тож без стресу.',
    },
    in: [HOME, WORK],
    hoursAgo: 30,
  },
  {
    key: 'taxAdvice',
    owner: 'iryna',
    category: 'advice',
    title: { uk: 'Податки для ФОП: відповім на питання', en: 'Taxes for sole traders: ask me' },
    otherNames: 'бухгалтер, податки, ФОП, accountant, taxes, tax return',
    uses: 'заповнити декларацію; зареєструвати ФОП; fill in a tax return; register as a sole trader',
    description: {
      uk: 'Працюю бухгалтеркою. Можу підказати з декларацією чи групою ФОП, ввечері або на вихідних.',
      en: 'I work as an accountant. Happy to help with a tax return or choosing a tax group, in the evening or at weekends.',
    },
    hoursAgo: 70,
  },
  {
    key: 'phoneSetup',
    owner: 'taras',
    category: 'digital',
    title: { uk: 'Налаштую смартфон батькам', en: 'Setting up a phone for your parents' },
    otherNames: 'смартфон, телефон, допомога, phone, smartphone, setup',
    uses: 'налаштувати телефон; встановити застосунки; set up a phone; install apps; video calls',
    description: {
      uk: 'Встановлю застосунки, відеодзвінки й великий шрифт. Терпляче поясню, як цим користуватися.',
      en: 'I install the apps, video calls and a larger font, and patiently explain how to use them.',
    },
    hoursAgo: 120,
  },
  {
    key: 'handTruck',
    owner: 'taras',
    category: 'moving',
    title: { uk: 'Візок для переїзду', en: 'Hand truck' },
    otherNames: 'візок, тачка, hand truck, dolly',
    uses: 'перевезти коробки; переїзд; винести холодильник; move boxes; moving house; carry a fridge',
    description: { uk: 'Витримує до 150 кг, колеса надувні.', en: 'Takes up to 150 kg, with pneumatic wheels.' },
    hoursAgo: 200,
  },
]

export const ITEM_IDS: Record<string, string> = Object.fromEntries(
  THINGS.map((thing, index) => [thing.key, uid('a000', index + 1)]),
)

export const items = (): DemoItem[] =>
  THINGS.map((thing, age) => ({
    id: ITEM_IDS[thing.key],
    owner: thing.owner,
    categoryId: thing.category,
    title: thing.title,
    otherNames: thing.otherNames,
    uses: thing.uses,
    description: thing.description ?? '',
    photos: thing.photo ? [thing.photo] : [],
    communities: thing.in ?? [HOME],
    createdAt: hoursAgo(thing.hoursAgo ?? age * 48 + 1),
    deleted: false,
  }))

export const suggestions = (): DemoSuggestion[] => [
  {
    id: uid('a200', 1),
    owner: 'olena',
    item: ITEM_IDS.ladder,
    photos: [PHOTOS.ladder.id],
    title: 'Алюмінієва драбина',
    description: 'Розкладна алюмінієва драбина з вісьмома сходинками.',
    categoryId: 'tools',
    createdAt: hoursAgo(2),
    reportedAt: null,
    wrong: [],
    comment: '',
  },
  {
    id: uid('a200', 2),
    owner: 'iryna',
    item: ITEM_IDS.projector,
    photos: [PHOTOS.projector.id],
    title: 'Портативна колонка',
    description: 'Невелика колонка з пультом.',
    categoryId: 'electronics',
    createdAt: hoursAgo(7 * 24),
    reportedAt: hoursAgo(7 * 24 - 1),
    wrong: ['title', 'description'],
    comment: 'Це проєктор, а не колонка.',
  },
  {
    id: uid('a200', 3),
    owner: 'emma',
    item: ITEM_IDS.guitar,
    photos: [PHOTOS.guitar.id],
    title: 'Acoustic guitar',
    description: 'A six-string acoustic guitar in good condition.',
    categoryId: 'music',
    createdAt: hoursAgo(8 * 24),
    reportedAt: null,
    wrong: [],
    comment: '',
  },
]

// Loans.

export interface DemoLoan {
  id: string
  item: string
  borrower: PersonKey
  startsOn: string
  endsOn: string
  status: LoanStatus
  createdAt: string
  finishedAt: string | null
  /** What the borrower wrote with the question. */
  note: Text
}

let loanCount = 0
function loan(
  thing: string,
  borrower: PersonKey,
  first: number,
  last: number,
  status: LoanStatus,
  note: Text = '',
): DemoLoan {
  const id = uid('b000', ++loanCount)
  const askedAt = Date.now() - (Math.max(0, -first) * 24 + 3) * 3_600_000
  const isOpen = status === 'requested' || status === 'accepted'
  return {
    id,
    item: ITEM_IDS[thing],
    borrower,
    startsOn: dayFromToday(first),
    endsOn: dayFromToday(last),
    status,
    createdAt: new Date(askedAt).toISOString(),
    finishedAt: isOpen ? null : hoursAgo(-last * 24),
    note,
  }
}

export const LOAN_IDS: Record<string, string> = {}

export function loans(): DemoLoan[] {
  loanCount = 0
  const all: Record<string, DemoLoan> = {
    ladderTaras: loan('ladder', 'taras', -1, 3, 'accepted', {
      uk: 'Привіт! Хочу пофарбувати стелю. Можна зайти ввечері?',
      en: 'Hi! I want to paint the ceiling. Can I come by this evening?',
    }),
    projector: loan('projector', 'olena', -6, -2, 'accepted'), // Should be back already.
    drillOlena: loan('drill', 'olena', 5, 6, 'requested', { uk: 'Треба повісити дві полиці.', en: 'I need to put up two shelves.' }),
    drillEmma: loan('drill', 'emma', 6, 7, 'requested', { en: 'Hi! I have a wardrobe to put together.', uk: 'Привіт! Треба зібрати шафу.' }),
    tentEmma: loan('tent', 'emma', 10, 12, 'requested', { en: 'Could I take it for a weekend in the mountains?', uk: 'Можна взяти на вихідні в гори?' }),
    potSofiia: loan('pot', 'sofiia', 2, 3, 'requested', { uk: 'Варитиму борщ на день народження, гостей буде багато.', en: "I'm cooking borscht for a birthday, there will be lots of guests." }),
    raclette: loan('raclette', 'taras', 7, 8, 'accepted', {
      en: 'For a cheese evening with the neighbours on the third floor.',
      uk: 'На сирну вечерю із сусідами з третього поверху.',
    }),
    generator: loan('generator', 'emma', -9, -9, 'declined'),
    guitar: loan('guitar', 'iryna', -24, -18, 'returned'),
    drillBack: loan('drill', 'olena', -20, -19, 'returned'),
    sewing: loan('sewing', 'iryna', -30, -28, 'returned', {
      uk: 'Треба вкоротити штори у вітальні.',
      en: 'I need to shorten the living room curtains.',
    }),
    tentBack: loan('tent', 'emma', -45, -40, 'returned'),
    projectorEmma: loan('projector', 'emma', -50, -49, 'returned'),
    ladderAndrii: loan('ladder', 'andrii', -60, -58, 'returned'),
    drillAndrii: loan('drill', 'andrii', -70, -69, 'returned'),
    tentTaras: loan('tent', 'taras', -90, -85, 'returned'),
  }
  for (const [key, value] of Object.entries(all)) LOAN_IDS[key] = value.id
  return Object.values(all)
}

// Requests: people asking for something nobody has added yet.

export interface DemoOffer {
  item: string
  byOwner: boolean
  keptUntil: string | null
  createdAt: string
}

export interface DemoRequest {
  id: string
  community: string
  author: PersonKey
  title: Text
  details: Text
  neededUntil: string | null
  createdAt: string
  closedAt: string | null
  offers: DemoOffer[]
}

export const REQUEST_IDS = { steamer: uid('c000', 1), sewing: uid('c000', 2), hammer: uid('c000', 3) }

export const requests = (): DemoRequest[] => [
  {
    id: REQUEST_IDS.hammer,
    community: HOME,
    author: 'andrii',
    title: { uk: 'Перфоратор', en: 'Hammer drill' },
    details: {
      uk: 'Треба просвердлити бетонну стіну, на пару годин.',
      en: 'I need to drill into a concrete wall, for a couple of hours.',
    },
    neededUntil: null,
    createdAt: hoursAgo(50),
    closedAt: null,
    offers: [{ item: ITEM_IDS.drill, byOwner: false, keptUntil: null, createdAt: hoursAgo(50) }],
  },
  {
    id: REQUEST_IDS.sewing,
    community: HOME,
    author: 'emma',
    title: { en: 'Sewing machine', uk: 'Швейна машинка' },
    details: { en: 'To shorten a pair of curtains.', uk: 'Щоб укоротити штори.' },
    neededUntil: dayFromToday(20),
    createdAt: hoursAgo(6),
    closedAt: null,
    offers: [
      { item: ITEM_IDS.sewing, byOwner: true, keptUntil: dayFromToday(2), createdAt: hoursAgo(4) },
    ],
  },
  {
    id: REQUEST_IDS.steamer,
    community: HOME,
    author: 'iryna',
    title: { uk: 'Відпарювач', en: 'Clothes steamer' },
    details: {
      uk: 'На один вечір, щоб привести до ладу штори.',
      en: 'For one evening, to get the curtains in shape.',
    },
    neededUntil: dayFromToday(10),
    createdAt: hoursAgo(5),
    closedAt: null,
    offers: [],
  },
]

// What happened while Olena was away. The texts are written when they are read, as on the server.

export type NotificationKind =
  | 'loan_requested'
  | 'loan_accepted'
  | 'loan_declined'
  | 'loan_taken'
  | 'loan_cancelled'
  | 'loan_overdue_borrower'
  | 'request_new'
  | 'request_offered'
  | 'request_matched'

export interface DemoNotification {
  id: string
  kind: NotificationKind
  actor: PersonKey
  loan?: string
  request?: string
  item?: string
  createdAt: string
  read: boolean
}

export const notifications = (): DemoNotification[] => [
  { id: uid('f000', 1), kind: 'loan_requested', actor: 'emma', loan: LOAN_IDS.tentEmma, createdAt: hoursAgo(2), read: false },
  { id: uid('f000', 2), kind: 'request_new', actor: 'iryna', request: REQUEST_IDS.steamer, createdAt: hoursAgo(5), read: false },
  { id: uid('f000', 3), kind: 'loan_requested', actor: 'sofiia', loan: LOAN_IDS.potSofiia, createdAt: hoursAgo(9), read: false },
  { id: uid('f000', 4), kind: 'loan_overdue_borrower', actor: 'iryna', loan: LOAN_IDS.projector, createdAt: hoursAgo(14), read: false },
  { id: uid('f000', 5), kind: 'loan_requested', actor: 'taras', loan: LOAN_IDS.ladderTaras, createdAt: hoursAgo(27), read: true },
  { id: uid('f000', 6), kind: 'request_new', actor: 'andrii', request: REQUEST_IDS.hammer, createdAt: hoursAgo(50), read: true },
  { id: uid('f000', 7), kind: 'loan_accepted', actor: 'iryna', loan: LOAN_IDS.projector, createdAt: hoursAgo(6 * 24 + 2), read: true },
]

export const NOTIFICATION_TEXTS: Record<Lang, Record<NotificationKind, string> & { months: string }> = {
  en: {
    loan_requested: '{who} wants to borrow it, {dates}',
    loan_accepted: 'You can have it, {dates}. Agree with {who} on how to get it',
    loan_declined: "{who} can't lend it, {dates}",
    loan_taken: 'Someone else will have it, {dates}. You can ask for other dates',
    loan_cancelled: '{who} cancelled the loan, {dates}',
    loan_overdue_borrower: 'It was due back on {end}. Please give it back to {who}',
    request_new: '{who} is looking for this. Do you have one? ({community})',
    request_offered: "{who} has this: {item}. It's kept for you for two days",
    request_matched: 'Someone added {item}. Could it be what you need?',
    months: 'January February March April May June July August September October November December',
  },
  uk: {
    loan_requested: '{who} хоче позичити, {dates}',
    loan_accepted: 'Можна брати, {dates}. {who} чекає, щоб домовитися про передачу',
    loan_declined: '{who} не може позичити, {dates}',
    loan_taken: 'Цими днями річ буде в когось іншого, {dates}. Можна попросити на інші дати',
    loan_cancelled: '{who} скасовує позику, {dates}',
    loan_overdue_borrower: 'Час повернення минув {end}. {who} чекає на свою річ',
    request_new: '{who} шукає цю річ. Може, маєте? ({community})',
    request_offered: '{who} має те, що ви шукаєте: {item}. Два дні її притримають для вас',
    request_matched: 'Додали нову річ: {item}. Можливо, це те, що ви шукаєте',
    months: 'січня лютого березня квітня травня червня липня серпня вересня жовтня листопада грудня',
  },
}

/** What the pretend AI service sees in a photo that the visitor uploaded themselves. */
export const PHOTO_GUESS: Record<Lang, { title: string; description: string; categoryId: string }> = {
  en: {
    title: 'Folding camping chair',
    description: 'A light folding chair with a cup holder. Comes in its own bag.',
    categoryId: 'outdoors',
  },
  uk: {
    title: 'Розкладний туристичний стілець',
    description: 'Легкий розкладний стілець із підстаканником. Складається в чохол.',
    categoryId: 'outdoors',
  },
}

type Guess = { title: string; description: string; categoryId: string }

/**
 * Sample photos that the demo puts into "Add a thing" by itself, in turn, and what the pretend AI
 * service sees in each. The file names are those in /demo-photos/.
 */
export const SAMPLE_GUESSES: Record<string, Record<Lang, Guess>> = {
  tent: {
    en: { title: 'Two-person dome tent', description: 'An orange dome tent with guy lines and pegs. Good for a weekend of camping.', categoryId: 'outdoors' },
    uk: { title: 'Двомісний намет', description: 'Помаранчевий намет-купол з відтяжками й кілочками. Підійде для походу на вихідні.', categoryId: 'outdoors' },
  },
  drill: {
    en: { title: 'Cordless drill with battery', description: 'A teal cordless drill with a battery pack and a bit fitted. For drilling holes and driving screws.', categoryId: 'tools' },
    uk: { title: 'Акумуляторний дриль-шуруповерт', description: 'Бірюзовий дриль з акумулятором і встановленим свердлом. Свердлить отвори й закручує шурупи.', categoryId: 'tools' },
  },
  guitar: {
    en: { title: 'Acoustic guitar', description: 'A six-string acoustic guitar with a light wooden top. Looks well kept.', categoryId: 'music' },
    uk: { title: 'Акустична гітара', description: 'Шестиструнна акустична гітара зі світлою дерев’яною декою. Виглядає доглянутою.', categoryId: 'music' },
  },
  'board-game': {
    en: { title: 'Strategy board game', description: 'A board game with hexagonal tiles, dice and cards, for three or four players.', categoryId: 'games' },
    uk: { title: 'Стратегічна настільна гра', description: 'Настільна гра з шестикутними плитками, кубиками й картками, на трьох-чотирьох гравців.', categoryId: 'games' },
  },
  projector: {
    en: { title: 'Home projector', description: 'A compact white projector for films and slides. Needs a wall or a screen.', categoryId: 'electronics' },
    uk: { title: 'Домашній проєктор', description: 'Компактний білий проєктор для фільмів і презентацій. Потрібна стіна або екран.', categoryId: 'electronics' },
  },
  'sewing-machine': {
    en: { title: 'Electric sewing machine', description: 'A blue electric sewing machine for mending and simple sewing.', categoryId: 'home' },
    uk: { title: 'Електрична швейна машинка', description: 'Синя електрична швейна машинка для ремонту одягу й простого шиття.', categoryId: 'home' },
  },
  suitcase: {
    en: { title: 'Yellow suitcase on wheels', description: 'A large hard-shell suitcase with a telescopic handle and four wheels.', categoryId: 'outdoors' },
    uk: { title: 'Жовта валіза на колесах', description: 'Велика валіза з твердим корпусом, висувною ручкою й чотирма колесами.', categoryId: 'outdoors' },
  },
  ladder: {
    en: { title: 'Folding aluminium stepladder', description: 'A folding stepladder with wide steps, about two metres tall.', categoryId: 'tools' },
    uk: { title: 'Розкладна алюмінієва драбина', description: 'Розкладна драбина з широкими сходинками, близько двох метрів заввишки.', categoryId: 'tools' },
  },
}

// Settings of this Komora, for the admin pages. Only placeholders: no real servers or secrets.

type Change = { at: string; by: string | null } | null

export const serverSettings = () => ({
  ai: {
    url: 'http://localhost:11434/v1' as string | null,
    text_model: 'example-text-model' as string | null,
    photo_model: 'example-vision-model' as string | null,
    search_model: 'example-embedding-model' as string | null,
    key_set: false,
    changed: null as Change,
  },
  email: {
    host: 'smtp.example.org' as string | null,
    port: 587,
    tls: false,
    user: 'komora@example.org' as string | null,
    from_address: 'Komora <komora@example.org>',
    password_set: true,
    changed: null as Change,
  },
  telegram: { token_set: true, changed: null as Change },
  admins: ['olena@example.org'],
})

export const CALLBACK_BASE = 'https://komora.example.org/api/auth/callback/'

export const providers = () => [
  {
    id: 'example-id',
    name: 'Example ID',
    issuer: 'https://id.example.org/realms/komora',
    client_id: 'komora',
    trust_email: true,
    registration: true,
    from_environment: true,
    callback_url: `${CALLBACK_BASE}example-id`,
  },
  {
    id: 'neighbourhood-login',
    name: 'Neighbourhood login',
    issuer: 'https://login.example.org',
    client_id: 'komora-demo',
    trust_email: false,
    registration: false,
    from_environment: false,
    callback_url: `${CALLBACK_BASE}neighbourhood-login`,
  },
]
