/**
 * A pretend Komora server that lives in the browser. It answers the web app's /api calls with the
 * same JSON as the real one (see backend/src/komora/** /routes.py), from data kept in memory.
 */
import i18next from 'i18next'
import type {
  CommunityInfo,
  ErrorCode,
  ItemCard,
  ItemDetail,
  LoanDetail,
  LoanInfo,
  LoanStatus,
  Member,
  MyItem,
  NotificationInfo,
  OfferInfo,
  Person,
  PhotoInfo,
  RequestDetail,
  RequestInfo,
  Role,
} from '../api/schema'
import * as data from './data'
import {
  type DemoItem,
  type DemoLoan,
  type DemoRequest,
  type Lang,
  ME,
  newId,
  PEOPLE,
  type PersonKey,
  PHOTO_FILES,
  today,
  tr,
} from './data'

// The state of this visit.

const db = {
  settings: data.mySettings(),
  /** Olena's own, which she can change in the settings. */
  contacts: { ...PEOPLE[ME].contacts },
  communities: data.communities(),
  invites: data.invites(),
  items: data.items(),
  suggestions: data.suggestions(),
  loans: data.loans(),
  requests: data.requests(),
  notifications: data.notifications(),
  server: data.serverSettings(),
  providers: data.providers(),
  /** Photos uploaded during the visit that are not part of a saved item yet. */
  unsaved: new Set<string>(),
}

let onBackgroundChange = () => {}

/** Called when something changes without the visitor doing it, such as an answer from a neighbour. */
export function setBackgroundListener(listener: () => void) {
  onBackgroundChange = listener
}

function later(ms: number, change: () => void) {
  setTimeout(() => {
    change()
    onBackgroundChange()
  }, ms)
}

class HttpError extends Error {
  readonly status: number
  readonly code: ErrorCode

  constructor(status: number, code: ErrorCode) {
    super(code)
    this.status = status
    this.code = code
  }
}

const fail = (status: number, code: ErrorCode): never => {
  throw new HttpError(status, code)
}

function lang(): Lang {
  return i18next.language?.startsWith('uk') ? 'uk' : 'en'
}

// Small helpers that the server gets from its database.

const nameOf = (who: PersonKey) => tr(PEOPLE[who].name, lang())
const ref = (who: PersonKey) => ({ id: PEOPLE[who].id, name: nameOf(who) })
/** How to reach someone. Komora has no chat, so lenders and borrowers get in touch this way. */
const contactsOf = (who: PersonKey) => (who === ME ? { ...db.contacts } : { ...PEOPLE[who].contacts })

/** Before someone lends or borrows, others must be able to get in touch with them. */
function mustBeReachable() {
  const { phone, telegram, whatsapp } = db.contacts
  if (!phone && !telegram && !whatsapp) fail(409, 'contacts_needed')
}

const categoryKind = (id: string) => data.CATEGORIES.find((c) => c.id === id)?.kind ?? 'thing'

// The same rules as the server's, in komora/fields.py.
function phone(value: unknown) {
  const text = String(value ?? '').trim()
  const digits = text.replace(/\D/g, '').length
  if (text && (!/^\+?[\d\s().-]+$/.test(text) || digits < 7 || digits > 15)) fail(422, 'unexpected' as ErrorCode)
  return text
}

function telegramName(value: unknown) {
  const text = String(value ?? '').trim().replace(/^(https?:\/\/)?(www\.)?(t|telegram)\.me\/|^@/, '')
  if (text && !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(text)) fail(422, 'unexpected' as ErrorCode)
  return text
}

const compareNames = (a: string, b: string) => a.toLowerCase().localeCompare(b.toLowerCase())

function community(slug: string) {
  return db.communities.find((c) => c.slug === slug)
}

/** The community, if Olena is in it. The same answer whether it exists or not. */
function membership(slug: string) {
  const found = community(slug)
  const mine = found?.members.find((m) => m.person === ME)
  if (!found || !mine) return fail(404, 'not_found')
  return { community: found, role: mine.role }
}

function adminMembership(slug: string) {
  const found = membership(slug)
  if (found.role === 'member') fail(403, 'forbidden')
  return found
}

const myCommunities = () =>
  db.communities.filter((c) => c.members.some((m) => m.person === ME)).map((c) => c.slug)

function communityInfo(slug: string): CommunityInfo {
  const { community: found, role } = membership(slug)
  return { slug, name: tr(found.name, lang()), role, member_count: found.members.length }
}

const communityRef = (slug: string) => ({ slug, name: tr(community(slug)!.name, lang()) })

const isMemberOf = (who: PersonKey, slug: string) =>
  !!community(slug)?.members.some((m) => m.person === who)

function item(id: string) {
  const found = db.items.find((i) => i.id === id && !i.deleted)
  return found ?? fail(404, 'not_found')
}

function visibleItem(id: string) {
  const found = item(id)
  const mine = myCommunities()
  if (found.owner !== ME && !found.communities.some((slug) => mine.includes(slug))) {
    fail(404, 'not_found')
  }
  return found
}

function ownItem(id: string) {
  const found = item(id)
  if (found.owner !== ME) fail(404, 'not_found')
  return found
}

const overlaps = (loan: DemoLoan, startsOn: string, endsOn: string) =>
  loan.startsOn <= endsOn && loan.endsOn >= startsOn

function card(thing: DemoItem): ItemCard {
  const now = today()
  const out = db.loans.filter(
    (loan) => loan.item === thing.id && loan.status === 'accepted' && loan.startsOn <= now,
  )
  const lastDay = out.length ? out.map((loan) => loan.endsOn).sort()[0] : null
  return {
    id: thing.id,
    title: tr(thing.title, lang()),
    category_id: thing.categoryId,
    owner: ref(thing.owner),
    mine: thing.owner === ME,
    photo: thing.photos[0] ?? null,
    taken: !!lastDay,
    back_on: lastDay && lastDay >= now ? lastDay : null,
  }
}

function keptOffer(itemId: string) {
  const now = today()
  for (const request of db.requests) {
    for (const offer of request.offers) {
      if (offer.item === itemId && offer.keptUntil && offer.keptUntil >= now) {
        return { request, offer }
      }
    }
  }
  return null
}

function itemDetail(thing: DemoItem): ItemDetail {
  const mine = thing.owner === ME
  const now = today()
  const kept = keptOffer(thing.id)
  const suggestion = mine
    ? db.suggestions.filter((s) => s.item === thing.id).at(-1)
    : undefined
  const shared = myCommunities()
  return {
    ...card(thing),
    description: tr(thing.description, lang()),
    other_names: mine ? thing.otherNames : '',
    photos: thing.photos,
    communities: thing.communities
      .filter((slug) => shared.includes(slug))
      .map(communityRef)
      .sort((a, b) => compareNames(a.name, b.name)),
    booked: db.loans
      .filter((loan) => loan.item === thing.id && loan.status === 'accepted')
      .sort((a, b) => a.startsOn.localeCompare(b.startsOn))
      .map((loan) => ({
        starts_on: loan.startsOn,
        ends_on: loan.endsOn > now ? loan.endsOn : now,
      })),
    kept: kept ? { until: kept.offer.keptUntil!, for_me: kept.request.author === ME } : null,
    suggestion: suggestion
      ? {
          id: suggestion.id,
          title: suggestion.title,
          description: suggestion.description,
          category_id: suggestion.categoryId,
          reported: !!suggestion.reportedAt,
        }
      : null,
    contacts: contactsOf(thing.owner),
  }
}

function myItem(thing: DemoItem): MyItem {
  return {
    ...card(thing),
    communities: thing.communities.map(communityRef).sort((a, b) => compareNames(a.name, b.name)),
  }
}

// Search: words in the title, other names and description, and by meaning in what it is for.

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’ʼ`]/g, "'")
    .match(/[\p{L}\p{N}']+/gu) ?? []

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const before = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
      previous = before
    }
  }
  return row[b.length]
}

const allTexts = (thing: DemoItem) =>
  words(
    [
      tr(thing.title, 'en'),
      tr(thing.title, 'uk'),
      thing.otherNames,
      tr(thing.description, 'en'),
      tr(thing.description, 'uk'),
    ].join(' '),
  )

function matches(thing: DemoItem, question: string[], fuzzy: boolean) {
  const own = allTexts(thing)
  return question.every((word) =>
    own.some(
      (other) =>
        other.startsWith(word) ||
        (fuzzy && distance(word, other.slice(0, word.length + 1)) <= (word.length > 5 ? 2 : 1)),
    ),
  )
}

const STOP_WORDS = new Set(['the', 'and', 'for', 'with', 'from', 'для', 'щоб', 'або', 'під', 'над'])

function sharedIn(slug: string) {
  return db.items
    .filter((thing) => !thing.deleted && thing.communities.includes(slug))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function search(slug: string, q: string, categories: string[], offset: number) {
  membership(slug)
  const question = words(q)
  let found = sharedIn(slug)
  let misspelt = false
  if (question.length) {
    const exact = found.filter((thing) => matches(thing, question, false))
    misspelt = !exact.length
    found = exact.length ? exact : found.filter((thing) => matches(thing, question, true))
    if (!found.length) misspelt = false
  }
  const counts = new Map<string, number>()
  for (const thing of found) counts.set(thing.categoryId, (counts.get(thing.categoryId) ?? 0) + 1)
  const chosen = categories.length
    ? found.filter((thing) => categories.includes(thing.categoryId))
    : found
  return {
    total: chosen.length,
    categories: [...counts.keys()].sort().map((id) => ({ id, count: counts.get(id)! })),
    items: chosen.slice(offset, offset + 24).map(card),
    misspelt,
  }
}

function similar(slug: string, q: string, categories: string[]) {
  membership(slug)
  const question = words(q).filter((word) => word.length > 2 && !STOP_WORDS.has(word))
  if (!question.length) return []
  const exact = new Set(search(slug, q, categories, 0).items.map((found) => found.id))
  return sharedIn(slug)
    .filter((thing) => !exact.has(thing.id))
    .filter((thing) => !categories.length || categories.includes(thing.categoryId))
    .filter((thing) => {
      const uses = words(thing.uses)
      return question.some((word) => uses.some((use) => use.startsWith(word.slice(0, 5))))
    })
    .slice(0, 6)
    .map(card)
}

function suggestCategory(title: string, description: string) {
  const question = words(`${title} ${description}`).filter((word) => word.length > 2)
  for (const category of data.CATEGORIES) {
    const hints = words(category.hints)
    if (question.some((word) => hints.some((hint) => hint.startsWith(word) || word.startsWith(hint)))) {
      return category.id
    }
  }
  for (const thing of db.items) {
    if (matches(thing, question.slice(0, 1), false) && question.length) return thing.categoryId
  }
  return null
}

// Loans.

function myLoan(id: string) {
  const loan = db.loans.find((l) => l.id === id)
  if (!loan) return fail(404, 'not_found')
  const owner = db.items.find((i) => i.id === loan.item)!.owner
  if (loan.borrower !== ME && owner !== ME) fail(404, 'not_found')
  return loan
}

const lenderOf = (loan: DemoLoan) => db.items.find((i) => i.id === loan.item)!.owner

function loanInfo(loan: DemoLoan): LoanInfo {
  const thing = db.items.find((i) => i.id === loan.item)!
  return {
    id: loan.id,
    item: {
      id: thing.id,
      title: tr(thing.title, lang()),
      category_id: thing.categoryId,
      photo: thing.photos[0] ?? null,
    },
    lender: ref(thing.owner),
    borrower: ref(loan.borrower),
    i_lend: thing.owner === ME,
    starts_on: loan.startsOn,
    ends_on: loan.endsOn,
    status: loan.status,
  }
}

function loanDetail(loan: DemoLoan): LoanDetail {
  const waiting = lenderOf(loan) === ME && loan.status === 'requested'
  return {
    ...loanInfo(loan),
    note: tr(loan.note, lang()),
    contacts: contactsOf(lenderOf(loan) === ME ? loan.borrower : lenderOf(loan)),
    also_asked: waiting
      ? db.loans.filter(
          (other) =>
            other.item === loan.item &&
            other.id !== loan.id &&
            other.status === 'requested' &&
            overlaps(other, loan.startsOn, loan.endsOn),
        ).length
      : 0,
  }
}

const OPEN: LoanStatus[] = ['requested', 'accepted']

function mustBe(loan: DemoLoan, ...statuses: LoanStatus[]) {
  if (!statuses.includes(loan.status)) fail(409, 'already_decided')
}

function finish(loan: DemoLoan, status: LoanStatus) {
  loan.status = status
  loan.finishedAt = new Date().toISOString()
}

function notify(notification: Omit<data.DemoNotification, 'id' | 'createdAt' | 'read'>) {
  db.notifications.unshift({
    ...notification,
    id: newId(),
    createdAt: new Date().toISOString(),
    read: false,
  })
}

function accept(loan: DemoLoan) {
  loan.status = 'accepted'
  for (const other of db.loans) {
    if (
      other.item === loan.item &&
      other.status === 'requested' &&
      overlaps(other, loan.startsOn, loan.endsOn)
    ) {
      finish(other, 'declined')
      if (other.borrower === ME) {
        notify({ kind: 'loan_taken', actor: lenderOf(loan), loan: other.id })
      }
    }
  }
  // What the borrower was looking for has been found.
  for (const request of db.requests) {
    if (
      request.author === loan.borrower &&
      !request.closedAt &&
      request.offers.some((offer) => offer.item === loan.item)
    ) {
      request.closedAt = new Date().toISOString()
    }
  }
}

function askToBorrow(itemId: string, body: { starts_on: string; ends_on: string; note?: string }) {
  const thing = visibleItem(itemId)
  if (thing.owner === ME) fail(403, 'forbidden')
  mustBeReachable()
  if (categoryKind(thing.categoryId) === 'help') fail(409, 'not_lent')
  if (body.starts_on < data.dayFromToday(-1)) fail(409, 'dates_passed')
  const kept = keptOffer(thing.id)
  if (kept && kept.request.author !== ME) fail(409, 'kept')
  const booked = db.loans.some(
    (loan) =>
      loan.item === thing.id &&
      loan.status === 'accepted' &&
      overlaps(loan, body.starts_on, body.ends_on),
  )
  if (booked) fail(409, 'dates_taken')
  const asked = db.loans.some(
    (loan) =>
      loan.item === thing.id &&
      loan.borrower === ME &&
      OPEN.includes(loan.status) &&
      overlaps(loan, body.starts_on, body.ends_on),
  )
  if (asked) fail(409, 'already_asked')
  const loan: DemoLoan = {
    id: newId(),
    item: thing.id,
    borrower: ME,
    startsOn: body.starts_on,
    endsOn: body.ends_on,
    status: 'requested',
    createdAt: new Date().toISOString(),
    finishedAt: null,
    note: (body.note ?? '').trim(),
  }
  db.loans.push(loan)
  if (kept) kept.offer.keptUntil = null // They had first go, and used it.
  // In the demo, neighbours answer quickly.
  later(6000, () => {
    if (loan.status !== 'requested') return
    const taken = db.loans.some(
      (other) =>
        other.item === loan.item &&
        other.status === 'accepted' &&
        overlaps(other, loan.startsOn, loan.endsOn),
    )
    if (taken) return
    accept(loan)
    notify({ kind: 'loan_accepted', actor: thing.owner, loan: loan.id })
  })
  return loanDetail(loan)
}

function changeLoan(id: string, action: string) {
  const loan = myLoan(id)
  const iLend = lenderOf(loan) === ME
  if (action !== 'cancel' && !iLend) fail(403, 'forbidden')
  switch (action) {
    case 'accept':
      mustBe(loan, 'requested')
      if (loan.endsOn < today()) fail(409, 'dates_passed')
      if (
        db.loans.some(
          (other) =>
            other.item === loan.item &&
            other.status === 'accepted' &&
            overlaps(other, loan.startsOn, loan.endsOn),
        )
      ) {
        fail(409, 'dates_taken')
      }
      accept(loan)
      break
    case 'decline':
      mustBe(loan, 'requested')
      finish(loan, 'declined')
      break
    case 'cancel':
      mustBe(loan, ...(iLend ? (['accepted'] as LoanStatus[]) : OPEN))
      finish(loan, 'cancelled')
      break
    case 'return':
      mustBe(loan, 'accepted')
      finish(loan, 'returned')
      break
    default:
      fail(404, 'not_found')
  }
  return loanDetail(loan)
}

// Requests.

function isOpen(request: DemoRequest) {
  return !request.closedAt && (!request.neededUntil || request.neededUntil >= today())
}

function visibleRequest(id: string) {
  const request = db.requests.find((r) => r.id === id)
  if (!request || !myCommunities().includes(request.community)) return fail(404, 'not_found')
  return request
}

const visibleOffers = (request: DemoRequest) => {
  const mine = myCommunities()
  return request.offers.filter((offer) => {
    const thing = db.items.find((i) => i.id === offer.item)
    return (
      thing &&
      !thing.deleted &&
      (thing.owner === ME || thing.communities.some((slug) => mine.includes(slug)))
    )
  })
}

function requestInfo(request: DemoRequest): RequestInfo {
  return {
    id: request.id,
    community: communityRef(request.community),
    title: tr(request.title, lang()),
    details: tr(request.details, lang()),
    author: ref(request.author),
    mine: request.author === ME,
    needed_until: request.neededUntil,
    created_at: request.createdAt,
    open: isOpen(request),
    offers: visibleOffers(request).length,
  }
}

function canClose(request: DemoRequest) {
  if (request.author === ME) return true
  const role = community(request.community)?.members.find((m) => m.person === ME)?.role
  return role === 'owner' || role === 'admin'
}

function requestDetail(request: DemoRequest): RequestDetail {
  const info = requestInfo(request)
  const now = today()
  const offers: OfferInfo[] = visibleOffers(request)
    .sort((a, b) => Number(b.byOwner) - Number(a.byOwner) || a.createdAt.localeCompare(b.createdAt))
    .map((offer) => ({
      item: card(db.items.find((i) => i.id === offer.item)!),
      by_owner: offer.byOwner,
      kept_until: offer.keptUntil && offer.keptUntil >= now ? offer.keptUntil : null,
    }))
  return { ...info, can_close: info.open && canClose(request), items: offers }
}

function offerItem(requestId: string, thing: DemoItem) {
  const request = visibleRequest(requestId)
  if (!isOpen(request)) fail(409, 'already_decided')
  if (!thing.communities.includes(request.community)) thing.communities.push(request.community)
  const keptUntil = data.dayFromToday(2)
  const existing = request.offers.find((offer) => offer.item === thing.id)
  if (existing) {
    existing.byOwner = true
    existing.keptUntil = keptUntil
  } else {
    request.offers.push({ item: thing.id, byOwner: true, keptUntil, createdAt: new Date().toISOString() })
  }
}

// Notifications, written in the language of whoever reads them.

function dayText(day: string, language: Lang) {
  const [, month, date] = day.split('-').map(Number)
  return `${date} ${data.NOTIFICATION_TEXTS[language].months.split(' ')[month - 1]}`
}

function daysText(first: string, last: string, language: Lang) {
  if (first === last) return dayText(first, language)
  if (first.slice(0, 7) === last.slice(0, 7)) {
    return `${Number(first.slice(8))}–${dayText(last, language)}`
  }
  return `${dayText(first, language)} – ${dayText(last, language)}`
}

function notificationInfo(n: data.DemoNotification, language: Lang): NotificationInfo {
  const loan = n.loan ? db.loans.find((l) => l.id === n.loan) : undefined
  const request = n.request ? db.requests.find((r) => r.id === n.request) : undefined
  const thing = n.item ? db.items.find((i) => i.id === n.item) : undefined
  const values: Record<string, string> = { who: tr(PEOPLE[n.actor].name, language) }
  if (loan) {
    values.dates = daysText(loan.startsOn, loan.endsOn, language)
    values.end = dayText(loan.endsOn, language)
  }
  if (request) values.community = tr(community(request.community)!.name, language)
  if (thing) values.item = tr(thing.title, language)
  const text = data.NOTIFICATION_TEXTS[language][n.kind].replace(
    /\{(\w+)\}/g,
    (_, key: string) => values[key] ?? '',
  )
  const about = request
    ? tr(request.title, language)
    : loan
      ? tr(db.items.find((i) => i.id === loan.item)!.title, language)
      : ''
  return {
    id: n.id,
    title: about,
    text,
    link: loan ? `/loans/${loan.id}` : `/requests/${request?.id}`,
    created_at: n.createdAt,
    read: n.read,
  }
}

// Olena herself.

function me(): Person {
  const s = db.settings
  return {
    id: PEOPLE[ME].id,
    name: nameOf(ME),
    email: PEOPLE[ME].email,
    emails: 'work',
    email_loans: s.emailLoans,
    email_requests: s.emailRequests,
    telegram: s.telegram,
    telegram_loans: s.telegramLoans,
    telegram_requests: s.telegramRequests,
    on_leaderboard: s.onLeaderboard,
    contacts: { ...db.contacts },
    admin: true,
  }
}

function slugify(name: string) {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  const base = slug || 'community'
  let candidate = base
  while (community(candidate)) candidate = `${base}-${Math.random().toString(16).slice(2, 6)}`
  return candidate
}

const RANK: Record<Role, number> = { member: 1, admin: 2, owner: 3 }

function memberPair(slug: string, userId: string) {
  const { community: found } = adminMembership(slug)
  const mine = found.members.find((m) => m.person === ME)!
  const theirs = found.members.find((m) => PEOPLE[m.person].id === userId)
  if (!theirs) return fail(404, 'not_found')
  if (theirs === mine || RANK[mine.role] <= RANK[theirs.role]) fail(403, 'forbidden')
  return { found, mine, theirs }
}

function afterLeaving(slug: string, who: PersonKey) {
  for (const thing of db.items) {
    if (thing.owner === who) thing.communities = thing.communities.filter((c) => c !== slug)
  }
  for (const request of db.requests) {
    if (request.community === slug && request.author === who && !request.closedAt) {
      request.closedAt = new Date().toISOString()
    }
  }
}

function inviteInfo(invite: data.DemoInvite) {
  return {
    id: invite.id,
    url: `${location.origin}/join/${invite.token}`,
    expires_at: invite.expiresAt,
    joined_count: invite.joinedCount,
  }
}

const usable = (invite: data.DemoInvite) =>
  !invite.revoked && (!invite.expiresAt || invite.expiresAt > new Date().toISOString())

function leaderboard(slug: string) {
  const { community: found } = membership(slug)
  const members = new Set(found.members.map((m) => m.person))
  const counts = new Map<PersonKey, number>()
  for (const loan of db.loans) {
    const owner = lenderOf(loan)
    if (loan.status === 'returned' && members.has(owner) && members.has(loan.borrower)) {
      counts.set(owner, (counts.get(owner) ?? 0) + 1)
    }
  }
  const shown = (who: PersonKey) => (who === ME ? db.settings.onLeaderboard : PEOPLE[who].onLeaderboard)
  return {
    places: [...counts.entries()]
      .filter(([who]) => shown(who))
      .sort(([a, x], [b, y]) => y - x || compareNames(nameOf(a), nameOf(b)))
      .slice(0, 10)
      .map(([who, lent]) => ({ id: PEOPLE[who].id, name: nameOf(who), lent })),
    mine: counts.get(ME) ?? 0,
    shown: db.settings.onLeaderboard,
  }
}

// Items: adding and changing them.

interface ItemBody {
  title: string
  description?: string
  other_names?: string
  category_id: string
  communities: string[]
  photos?: string[]
  suggestion_id?: string | null
  answers_request?: string | null
}

function photoInfoOf(id: string, thing?: DemoItem): PhotoInfo {
  const known = thing?.photos.find((p) => p.id === id) ?? uploads.get(id)
  return known ?? fail(404, 'not_found')
}

function fillIn(thing: DemoItem, body: ItemBody) {
  if (!data.CATEGORIES.some((c) => c.id === body.category_id)) fail(404, 'not_found')
  const mine = myCommunities()
  if (body.communities.some((slug) => !mine.includes(slug))) fail(404, 'not_found')
  const photos = (body.photos ?? []).map((id) => photoInfoOf(id, thing))
  thing.title = body.title.trim()
  thing.description = (body.description ?? '').trim()
  thing.otherNames = (body.other_names ?? '').trim()
  thing.categoryId = body.category_id
  thing.communities = [...new Set(body.communities)]
  thing.photos = photos
  for (const photo of photos) db.unsaved.delete(photo.id)
  for (const request of db.requests) {
    if (!thing.communities.includes(request.community)) {
      request.offers = request.offers.filter((offer) => offer.item !== thing.id)
    }
  }
  if (body.suggestion_id) {
    const suggestion = db.suggestions.find((s) => s.id === body.suggestion_id && !s.item)
    if (suggestion) suggestion.item = thing.id
  }
}

function createItem(body: ItemBody) {
  mustBeReachable()
  const thing: DemoItem = {
    id: newId(),
    owner: ME,
    categoryId: body.category_id,
    title: '',
    otherNames: '',
    uses: '',
    description: '',
    photos: [],
    communities: [],
    createdAt: new Date().toISOString(),
    deleted: false,
  }
  fillIn(thing, body)
  db.items.push(thing)
  if (body.answers_request) offerItem(body.answers_request, thing)
  return itemDetail(thing)
}

function deleteItem(id: string) {
  const thing = ownItem(id)
  for (const loan of db.loans) {
    if (loan.item !== thing.id) continue
    if (loan.status === 'accepted') fail(409, 'on_loan')
    if (loan.status === 'requested') finish(loan, 'declined')
  }
  thing.deleted = true
  thing.communities = []
  for (const request of db.requests) {
    request.offers = request.offers.filter((offer) => offer.item !== thing.id)
  }
}

// Photos: uploads stay in the browser.

const uploads = new Map<string, PhotoInfo>()
/** Which sample photo an upload is, by its id. */
const samples = new Map<string, string>()

async function uploadPhoto(request: Request) {
  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) return fail(422, 'photo_unreadable')
  if (file.size > 25 * 1024 * 1024) fail(413, 'photo_too_big')
  if (db.unsaved.size >= 30) fail(409, 'too_many_photos')
  let width: number
  let height: number
  try {
    const bitmap = await createImageBitmap(file)
    ;({ width, height } = bitmap)
    bitmap.close()
  } catch {
    return fail(422, 'photo_unreadable')
  }
  const photo = { id: newId(), width, height }
  // The demo names the sample photos it puts in by itself, so that the AI can "recognise" them.
  const sample = /^demo-sample-(.+)\.webp$/.exec(file.name)?.[1]
  if (sample && data.SAMPLE_GUESSES[sample]) samples.set(photo.id, sample)
  PHOTO_FILES[photo.id] = URL.createObjectURL(file)
  uploads.set(photo.id, photo)
  db.unsaved.add(photo.id)
  return photo
}

function suggestFromPhotos(body: { photos: string[]; title?: string | null; language: Lang }) {
  if (!body.photos.length || body.photos.some((id) => !uploads.has(id) && !PHOTO_FILES[id])) {
    fail(404, 'not_found')
  }
  const sample = body.photos.map((id) => samples.get(id)).find(Boolean)
  const guesses = sample ? data.SAMPLE_GUESSES[sample] : data.PHOTO_GUESS
  const guess = guesses[body.language] ?? guesses.en
  const suggestion: data.DemoSuggestion = {
    id: newId(),
    owner: ME,
    item: null,
    photos: body.photos,
    title: body.title?.trim() || guess.title,
    description: guess.description,
    categoryId: guess.categoryId,
    createdAt: new Date().toISOString(),
    reportedAt: null,
    wrong: [],
    comment: '',
  }
  db.suggestions.push(suggestion)
  return {
    id: suggestion.id,
    title: suggestion.title,
    description: suggestion.description,
    category_id: suggestion.categoryId,
    reported: false,
  }
}

// Admin pages.

const changedNow = () => ({ at: new Date().toISOString(), by: nameOf(ME) })
const emptyToNull = (value: string | null | undefined) => (value?.trim() ? value.trim() : null)

function aiAnswers() {
  const answers = [...db.suggestions]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => {
      const thing = s.item ? db.items.find((i) => i.id === s.item && !i.deleted) : undefined
      return {
        id: s.id,
        created_at: s.createdAt,
        model: db.server.ai.photo_model ?? 'example-vision-model',
        photos: s.photos,
        photos_removed: 0,
        written: { title: s.title, description: s.description, category_id: s.categoryId },
        now: thing
          ? {
              title: tr(thing.title, lang()),
              description: tr(thing.description, lang()),
              category_id: thing.categoryId,
            }
          : null,
        reported_at: s.reportedAt,
        wrong: s.wrong,
        comment: s.comment,
      }
    })
  return {
    answers,
    reported: db.suggestions.filter((s) => s.reportedAt).length,
    never_saved: db.suggestions.filter((s) => !s.item).length,
  }
}

function providerList() {
  return { providers: db.providers, callback_base: data.CALLBACK_BASE, registration: true }
}

interface ProviderBody {
  kind: 'google' | 'microsoft' | 'other'
  name?: string | null
  issuer?: string | null
  client_id: string
  trust_email: boolean
  registration: boolean
}

function providerWhere(body: ProviderBody) {
  if (body.kind === 'google') return { id: 'google', name: 'Google', issuer: 'https://accounts.example.org' }
  if (body.kind === 'microsoft') {
    return { id: 'microsoft', name: 'Microsoft', issuer: 'https://login.example.org/organization/v2.0' }
  }
  if (!body.name?.trim() || !body.issuer?.trim()) return fail(422, 'provider_incomplete')
  return { id: slugify(body.name).replace(/-[0-9a-f]{4}$/, ''), name: body.name.trim(), issuer: body.issuer.trim() }
}

// The routes, as in the server's routers.

type Handler = (args: {
  params: string[]
  query: URLSearchParams
  body: () => Promise<any>
  request: Request
}) => unknown

const routes: [string, RegExp, Handler][] = []
const route = (method: string, path: string, handler: Handler) =>
  routes.push([method, new RegExp(`^/api${path.replace(/\{\w+\}/g, '([^/]+)')}$`), handler])

route('GET', '/session', () => ({
  user: me(),
  providers: [{ id: 'example-id', name: 'Example ID', registration: true }],
  photo_suggestions: !!db.server.ai.photo_model,
}))
route('PATCH', '/me', async ({ body }) => {
  const change = await body()
  const s = db.settings
  if (change.email_loans != null) s.emailLoans = change.email_loans
  if (change.email_requests != null) s.emailRequests = change.email_requests
  if (change.telegram_loans != null) s.telegramLoans = change.telegram_loans
  if (change.telegram_requests != null) s.telegramRequests = change.telegram_requests
  if (change.on_leaderboard != null) s.onLeaderboard = change.on_leaderboard
  if (change.contacts) {
    const contacts = {
      phone: phone(change.contacts.phone),
      telegram: telegramName(change.contacts.telegram),
      whatsapp: phone(change.contacts.whatsapp),
    }
    Object.assign(db.contacts, contacts)
  }
  return me()
})
route('POST', '/me/telegram', () => {
  // Pretend that the visitor pressed Start in the bot a few seconds later.
  later(4000, () => {
    db.settings.telegram = 'connected'
  })
  return { url: 'https://example.org/komora-demo-telegram-bot' }
})
route('DELETE', '/me/telegram', () => {
  db.settings.telegram = 'not_connected'
  return me()
})
// In the demo, the visitor stays signed in: the page reloads with a note.
route('POST', '/auth/logout', () => ({ redirect_to: '/?demo=signed-out' }))

route('GET', '/communities', () =>
  myCommunities()
    .map(communityInfo)
    .sort((a, b) => compareNames(a.name, b.name)),
)
route('POST', '/communities', async ({ body }) => {
  const { name } = await body()
  const slug = slugify(name)
  db.communities.push({
    slug,
    name: name.trim(),
    members: [{ person: ME, role: 'owner', joinedAt: new Date().toISOString() }],
  })
  return communityInfo(slug)
})
route('GET', '/communities/{slug}', ({ params: [slug] }) => communityInfo(slug))
route('PATCH', '/communities/{slug}', async ({ params: [slug], body }) => {
  const { community: found } = adminMembership(slug)
  found.name = (await body()).name.trim()
  return communityInfo(slug)
})
route('GET', '/communities/{slug}/members', ({ params: [slug] }) =>
  membership(slug)
    .community.members.map(
      (m): Member => ({ id: PEOPLE[m.person].id, name: nameOf(m.person), role: m.role, joined_at: m.joinedAt }),
    )
    .sort((a, b) => compareNames(a.name, b.name)),
)
route('PATCH', '/communities/{slug}/members/{user_id}', async ({ params: [slug, userId], body }) => {
  const { mine, theirs } = memberPair(slug, userId)
  const { role } = (await body()) as { role: Role }
  if (role === 'owner' && mine.role !== 'owner') fail(403, 'forbidden')
  if (role === 'owner') mine.role = 'admin'
  theirs.role = role
  return { id: userId, name: nameOf(theirs.person), role: theirs.role, joined_at: theirs.joinedAt }
})
route('DELETE', '/communities/{slug}/members/{user_id}', ({ params: [slug, userId] }) => {
  const { found, theirs } = memberPair(slug, userId)
  found.members = found.members.filter((m) => m !== theirs)
  afterLeaving(slug, theirs.person)
})
route('POST', '/communities/{slug}/leave', ({ params: [slug] }) => {
  const { community: found, role } = membership(slug)
  if (role === 'owner') {
    if (found.members.length > 1) fail(409, 'owner_must_hand_over')
    db.communities = db.communities.filter((c) => c !== found)
    return
  }
  found.members = found.members.filter((m) => m.person !== ME)
  afterLeaving(slug, ME)
})
route('GET', '/communities/{slug}/leaderboard', ({ params: [slug] }) => leaderboard(slug))

route('GET', '/communities/{slug}/invites', ({ params: [slug] }) => {
  adminMembership(slug)
  return db.invites.filter((i) => i.community === slug && usable(i)).reverse().map(inviteInfo)
})
route('POST', '/communities/{slug}/invites', async ({ params: [slug], body }) => {
  adminMembership(slug)
  const { expires_in_days: days } = await body()
  const invite = {
    id: newId(),
    community: slug,
    token: Math.random().toString(36).slice(2, 12),
    expiresAt: days ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
    joinedCount: 0,
    revoked: false,
  }
  db.invites.push(invite)
  return inviteInfo(invite)
})
route('DELETE', '/communities/{slug}/invites/{invite_id}', ({ params: [slug, id] }) => {
  adminMembership(slug)
  const invite = db.invites.find((i) => i.id === id && i.community === slug)
  if (invite) invite.revoked = true
})
route('GET', '/invites/{token}', ({ params: [token] }) => {
  const invite = db.invites.find((i) => i.token === token && usable(i))
  const found = invite && community(invite.community)
  if (!found) return fail(404, 'invite_invalid')
  return {
    community_name: tr(found.name, lang()),
    member_count: found.members.length,
    already_member_of: isMemberOf(ME, found.slug) ? found.slug : null,
  }
})
route('POST', '/invites/{token}/accept', ({ params: [token] }) => {
  const invite = db.invites.find((i) => i.token === token && usable(i))
  const found = invite && community(invite.community)
  if (!invite || !found) return fail(404, 'invite_invalid')
  if (!isMemberOf(ME, found.slug)) {
    found.members.push({ person: ME, role: 'member', joinedAt: new Date().toISOString() })
    invite.joinedCount++
  }
  return communityInfo(found.slug)
})

route('GET', '/categories', () =>
  data.CATEGORIES.map(({ id, en, uk, kind }) => ({ id, names: { en, uk }, kind: kind ?? 'thing' })),
)
route('POST', '/categories/suggestion', async ({ body }) => {
  const { title, description } = await body()
  await wait(500)
  return { category_id: suggestCategory(title, description ?? '') }
})
route('GET', '/communities/{slug}/items', ({ params: [slug], query }) =>
  search(slug, query.get('q') ?? '', query.getAll('category'), Number(query.get('offset') ?? 0)),
)
route('GET', '/communities/{slug}/items/similar', async ({ params: [slug], query }) => {
  await wait(700) // As if the AI service were reading the question.
  return similar(slug, query.get('q') ?? '', query.getAll('category'))
})
route('GET', '/items', () =>
  db.items
    .filter((thing) => thing.owner === ME && !thing.deleted)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(myItem),
)
route('POST', '/items', async ({ body }) => createItem(await body()))
route('GET', '/items/{item_id}', ({ params: [id] }) => itemDetail(visibleItem(id)))
route('PUT', '/items/{item_id}', async ({ params: [id], body }) => {
  const thing = ownItem(id)
  fillIn(thing, await body())
  return itemDetail(thing)
})
route('DELETE', '/items/{item_id}', ({ params: [id] }) => deleteItem(id))
route('POST', '/items/suggestion', async ({ body }) => {
  const question = await body()
  await wait(2500) // Looking at photos takes the real thing a while too.
  return suggestFromPhotos(question)
})
route('POST', '/suggestions/{suggestion_id}/report', async ({ params: [id], body }) => {
  const suggestion = db.suggestions.find((s) => s.id === id && s.owner === ME)
  if (!suggestion) return fail(404, 'not_found')
  const report = await body()
  suggestion.reportedAt = new Date().toISOString()
  suggestion.wrong = [...report.wrong].sort()
  suggestion.comment = report.comment ?? ''
})
route('POST', '/photos', ({ request }) => uploadPhoto(request))
route('DELETE', '/photos/{photo_id}', ({ params: [id] }) => {
  if (!db.unsaved.delete(id)) fail(404, 'not_found')
})

route('GET', '/loans', () => {
  const mine = db.loans.filter((loan) => loan.borrower === ME || lenderOf(loan) === ME)
  const now = mine
    .filter((loan) => OPEN.includes(loan.status))
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn) || a.id.localeCompare(b.id))
  const past = mine
    .filter((loan) => !OPEN.includes(loan.status))
    .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))
    .slice(0, 50)
  return [...now, ...past].map(loanInfo)
})
route('POST', '/items/{item_id}/loans', async ({ params: [id], body }) => askToBorrow(id, await body()))
route('GET', '/loans/{loan_id}', ({ params: [id] }) => loanDetail(myLoan(id)))
route('POST', '/loans/{loan_id}/{action}', ({ params: [id, action] }) => changeLoan(id, action))

route('GET', '/communities/{slug}/requests', ({ params: [slug] }) => {
  membership(slug)
  return db.requests
    .filter((r) => r.community === slug && isOpen(r))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(requestInfo)
})
route('POST', '/communities/{slug}/requests', async ({ params: [slug], body }) => {
  membership(slug)
  const { title, details, needed_until } = await body()
  const request: DemoRequest = {
    id: newId(),
    community: slug,
    author: ME,
    title: title.trim(),
    details: (details ?? '').trim(),
    neededUntil: needed_until ?? null,
    createdAt: new Date().toISOString(),
    closedAt: null,
    offers: [],
  }
  db.requests.push(request)
  // Komora compares the request with what is shared there, as the server's worker does.
  const question = words(request.title as string)
  for (const thing of sharedIn(slug)) {
    if (thing.owner !== ME && question.length && matches(thing, question, false)) {
      request.offers.push({ item: thing.id, byOwner: false, keptUntil: null, createdAt: request.createdAt })
    }
  }
  return requestDetail(request)
})
route('GET', '/requests/{request_id}', ({ params: [id] }) => requestDetail(visibleRequest(id)))
route('POST', '/requests/{request_id}/close', ({ params: [id] }) => {
  const request = visibleRequest(id)
  if (!canClose(request)) fail(403, 'forbidden')
  request.closedAt ??= new Date().toISOString()
  return requestDetail(request)
})
route('POST', '/requests/{request_id}/offers', async ({ params: [id], body }) => {
  offerItem(id, ownItem((await body()).item_id))
  return requestDetail(visibleRequest(id))
})

route('GET', '/notifications', ({ query }) => {
  const language: Lang = query.get('lang') === 'uk' ? 'uk' : 'en'
  return {
    unread: db.notifications.filter((n) => !n.read).length,
    latest: db.notifications.slice(0, 50).map((n) => notificationInfo(n, language)),
  }
})
route('POST', '/notifications/read', async ({ body }) => {
  const { loan_id: loanId, request_id: requestId } = await body()
  for (const n of db.notifications) {
    if ((!loanId && !requestId) || (loanId && n.loan === loanId) || (requestId && n.request === requestId)) {
      n.read = true
    }
  }
})

route('GET', '/admin/settings', () => db.server)
route('PUT', '/admin/settings/ai', async ({ body }) => {
  const change = await body()
  const ai = db.server.ai
  ai.url = emptyToNull(change.url)
  ai.text_model = emptyToNull(change.text_model)
  ai.photo_model = emptyToNull(change.photo_model)
  ai.search_model = emptyToNull(change.search_model)
  if (change.key != null) ai.key_set = !!change.key
  ai.changed = changedNow()
  return db.server
})
route('POST', '/admin/settings/ai/check', async () => {
  await wait(800)
  return { problem: null, models: ['example-text-model', 'example-vision-model', 'example-embedding-model'] }
})
route('PUT', '/admin/settings/email', async ({ body }) => {
  const change = await body()
  const email = db.server.email
  email.host = emptyToNull(change.host)
  email.port = change.port
  email.tls = change.tls
  email.user = emptyToNull(change.user)
  email.from_address = change.from_address
  if (change.password != null) email.password_set = !!change.password
  email.changed = changedNow()
  return db.server
})
route('POST', '/admin/settings/email/check', async () => {
  await wait(800)
  return { problem: null, sent_to: PEOPLE[ME].email }
})
route('PUT', '/admin/settings/telegram', async ({ body }) => {
  const change = await body()
  if (change.token != null) db.server.telegram.token_set = !!change.token
  db.server.telegram.changed = changedNow()
  return db.server
})
route('POST', '/admin/settings/telegram/check', async () => {
  await wait(800)
  return { problem: null, bot: 'example_komora_bot' }
})
route('DELETE', '/admin/settings/{group}', ({ params: [group] }) => {
  const fresh = data.serverSettings()
  if (group === 'ai' || group === 'email' || group === 'telegram') {
    Object.assign(db.server[group], fresh[group])
  }
  return db.server
})
route('GET', '/admin/ai-answers', () => aiAnswers())
route('GET', '/admin/providers', () => providerList())
route('POST', '/admin/providers/check', async ({ body }) => {
  const where = providerWhere(await body())
  await wait(800)
  return { problem: null, issuer: where.issuer, callback_url: data.CALLBACK_BASE + where.id }
})
route('POST', '/admin/providers', async ({ body }) => {
  const provider: ProviderBody = await body()
  const where = providerWhere(provider)
  if (db.providers.some((p) => p.id === where.id)) fail(409, 'provider_exists')
  db.providers.push({
    ...where,
    client_id: provider.client_id,
    trust_email: provider.trust_email,
    registration: provider.registration,
    from_environment: false,
    callback_url: data.CALLBACK_BASE + where.id,
  })
  return providerList()
})
route('DELETE', '/admin/providers/{provider_id}', ({ params: [id] }) => {
  db.providers = db.providers.filter((p) => p.id !== id || p.from_environment)
  return providerList()
})

// Answering.

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status: body === undefined && status < 300 ? 204 : status,
    headers: { 'Content-Type': 'application/json' },
  })

/** Answers that were errors, for the demo's own checks (scripts/check.mjs). */
const failures: string[] = []
Object.assign(window, { __demoFailures: failures })

export async function answer(request: Request): Promise<Response> {
  const response = await respond(request)
  if (response.status >= 400) {
    failures.push(`${request.method} ${new URL(request.url).pathname} ${response.status}`)
  }
  return response
}

async function respond(request: Request): Promise<Response> {
  const url = new URL(request.url)
  await wait(60 + Math.random() * 140) // A little, as over a network.
  const path = url.pathname.replace(/\/$/, '')
  const candidates = routes.filter(([, pattern]) => pattern.test(path))
  const found = candidates.find(([method]) => method === request.method)
  if (!found) return json(candidates.length ? 405 : 404, { code: 'not_found' })
  const [, pattern, handler] = found
  const params = pattern.exec(path)!.slice(1).map(decodeURIComponent)
  try {
    const result = await handler({
      params,
      query: url.searchParams,
      body: () => request.clone().json(),
      request,
    })
    return json(200, result)
  } catch (error) {
    if (error instanceof HttpError) return json(error.status, { code: error.code })
    console.warn('[demo] Unexpected error in the pretend server', error)
    return json(500, { code: 'unexpected' })
  }
}
