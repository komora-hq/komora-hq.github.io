// Opens every main page of the built demo in English and Ukrainian, tries the main flows, and
// fails on console errors, page errors, failed requests or error answers from the pretend server.
//
//   node scripts/serve.mjs 4173 &
//   FRONTEND=.build/frontend node scripts/check.mjs [http://localhost:4173]
//
// Playwright comes from the app's own dev dependencies, in the copy that build.sh makes.
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const frontend = resolve(process.env.FRONTEND ?? '.build/frontend')
const { chromium } = createRequire(`${frontend}/package.json`)('@playwright/test')
const base = process.argv[2] ?? 'http://localhost:4173'
const shots = resolve(import.meta.dirname, '../screenshots')
mkdirSync(shots, { recursive: true })

const id = (kind, n) => `0194e5a0-${kind}-7000-8000-${String(n).padStart(12, '0')}`
const ladder = id('a000', 1)
const drill = id('a000', 2)
const tentLoan = id('b000', 5)
const ladderLoan = id('b000', 1)
const sewingRequest = id('c000', 2)
const englishPractice = id('a000', 24) // Help, not a thing to borrow.
const taxAdvice = id('a000', 25)

const PAGES = [
  ['/', 'home'], // What Komora is, for everyone.
  ['/communities', 'communities'],
  ['/c/sadova-12', 'community'],
  ['/c/sadova-12?q=drill', null],
  ['/c/sadova-12?q=%D0%BA%D1%96%D0%BD%D0%BE', 'search-by-meaning'], // кіно
  ['/c/sadova-12?q=ladr', null], // Misspelt.
  ['/c/sadova-12?category=tools&category=outdoors', null],
  ['/c/sadova-12/requests', 'requests'],
  ['/c/sadova-12/requests/new?title=Steamer', null],
  ['/c/sadova-12/people', 'people'],
  ['/c/the-office', null],
  ['/c/the-office/people', null],
  ['/items', 'my-things'],
  ['/items/new', 'add-thing'],
  [`/items/${ladder}`, null],
  [`/items/${drill}`, 'thing'],
  [`/items/${ladder}/edit`, null],
  [`/items/${englishPractice}`, 'help'],
  ['/loans', 'loans'],
  [`/loans/${ladderLoan}`, 'loan'],
  [`/loans/${tentLoan}`, null],
  [`/requests/${sewingRequest}`, 'request'],
  ['/notifications', 'notifications'],
  ['/settings', 'settings'],
  ['/admin', 'admin-settings'],
  ['/admin/sign-in', 'admin-sign-in'],
  ['/admin/ai', 'admin-ai'],
  ['/join/book-club', 'join'],
  ['/no-such-page', null],
]

const problems = []
const browser = await chromium.launch()

async function open(language, viewport) {
  const context = await browser.newContext({ viewport, locale: language === 'uk' ? 'uk-UA' : 'en-GB' })
  await context.addInitScript((lang) => localStorage.setItem('komora-language', lang), language)
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    // Deep links are answered by 404.html with status 404, as on GitHub Pages, and the browser
    // says so for the page itself. That is how they work there, so it is no problem.
    const isPage = message.location().url === page.url() && message.text().includes('404')
    if (!isPage) problems.push(`${language} ${page.url()}: console: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`${language} ${page.url()}: page error: ${error.message}`))
  page.on('requestfailed', (request) =>
    problems.push(`${language} ${page.url()}: request failed: ${request.url()}`),
  )
  page.on('response', (response) => {
    const url = new URL(response.url())
    // Deep links get 404.html with status 404, as on GitHub Pages: that is how they work.
    if (response.status() >= 400 && response.request().resourceType() !== 'document') {
      problems.push(`${language} ${page.url()}: ${response.status()} ${url.pathname}`)
    }
    if (url.pathname.startsWith('/api/')) problems.push(`${language}: reached the network: ${url.pathname}`)
  })
  return { context, page }
}

async function settle(page) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(900) // Search by meaning and other pretend AI answers take a moment.
  if (new URL(page.url()).pathname === '/items/new') {
    // The demo puts in a sample photo and asks the AI, which fills in the name a while later.
    await page.waitForFunction(() => document.querySelector('#title')?.value, null, { timeout: 15000 })
    await page.waitForTimeout(1500)
  }
}

/** What the pretend AI sees in each sample photo that the demo puts into "Add a thing". */
const SAMPLE_TITLES = [
  'Two-person dome tent',
  'Cordless drill with battery',
  'Acoustic guitar',
  'Strategy board game',
  'Home projector',
  'Electric sewing machine',
  'Yellow suitcase on wheels',
  'Folding aluminium stepladder',
]

async function failures(page, language) {
  const found = await page.evaluate(() => window.__demoFailures.splice(0))
  for (const failure of found) problems.push(`${language} ${page.url()}: pretend server said ${failure}`)
}

for (const language of ['en', 'uk']) {
  const { context, page } = await open(language, { width: 1280, height: 900 })
  for (const [path, shot] of PAGES) {
    await page.goto(base + path)
    await settle(page)
    const banner = await page.locator('#demo-banner [role=note]').isVisible()
    if (!banner) problems.push(`${language} ${path}: no demo banner`)
    const main = (await page.locator('main').innerText()).trim()
    if (!main && path !== '/no-such-page') problems.push(`${language} ${path}: empty page`)
    if (path === '/') {
      const how = language === 'uk' ? 'Як це працює' : 'How it works'
      if (!(await page.getByRole('heading', { name: how }).count())) problems.push(`${language} /: no "${how}"`)
    }
    if (path !== '/no-such-page') await failures(page, language)
    else await page.evaluate(() => window.__demoFailures.splice(0))
    if (shot) await page.screenshot({ path: `${shots}/${language}-desktop-${shot}.png`, fullPage: true })
  }
  await context.close()
}

// Phone size.
for (const language of ['en', 'uk']) {
  const { context, page } = await open(language, { width: 390, height: 844 })
  for (const [path, shot] of [
    ['/', 'home'],
    ['/c/sadova-12', 'community'],
    [`/items/${drill}`, 'thing'],
    ['/loans', 'loans'],
    ['/items/new', 'add-thing'],
  ]) {
    await page.goto(base + path)
    await settle(page)
    await failures(page, language)
    await page.screenshot({ path: `${shots}/${language}-phone-${shot}.png` })
  }
  await context.close()
}

// The main flows, in English.
{
  const { context, page } = await open('en', { width: 1280, height: 900 })
  // Within the app, as a visitor clicking links would: reloading would start the demo again.
  const go = async (path) => {
    await page.evaluate((to) => {
      history.pushState(null, '', to)
      dispatchEvent(new PopStateEvent('popstate'))
    }, path)
    await page.waitForTimeout(400)
  }
  await page.goto(`${base}/`)
  const step = async (name, run) => {
    try {
      await run()
      await failures(page, 'en')
    } catch (error) {
      problems.push(`flow "${name}": ${error.message.split('\n')[0]}`)
    }
  }

  await step('the owner reads the note, sees the contacts and accepts', async () => {
    await go(`/loans/${tentLoan}`)
    await page.getByText('Could I take it for a weekend in the mountains?').waitFor()
    await page.getByRole('link', { name: '+44 20 5555 0104' }).waitFor()
    await page.getByRole('link', { name: '@emma_wilson_demo in Telegram' }).waitFor()
    await page.getByRole('button', { name: 'Accept' }).click()
    await page.getByText('Agreed').first().waitFor()
  })

  await step('mark a loan as returned', async () => {
    await go(`/loans/${ladderLoan}`)
    await page.getByRole('button', { name: 'Mark as returned' }).click()
    await page.getByText('Returned').first().waitFor()
  })

  await step('ask to borrow, and the owner accepts', async () => {
    await go(`/items/${id('a000', 7)}`) // Taras's suitcase.
    await page.getByRole('button', { name: /next month/i }).click()
    const days = page.locator('[role=gridcell] button:not([disabled])')
    await days.nth(3).click()
    await days.nth(5).click()
    await page.getByLabel('Note').fill('For a trip to the seaside.')
    await page.getByRole('button', { name: /^Ask for/ }).click()
    await page.waitForURL(/\/loans\//)
    await page.getByText('Waiting for an answer').first().waitFor()
    await page.getByText('For a trip to the seaside.').waitFor()
    await page.getByRole('link', { name: '+380 55 555 01 02' }).waitFor() // Taras's phone.
    await page.waitForTimeout(6500)
    await page.getByText('Agreed').first().waitFor({ timeout: 5000 })
    await page.screenshot({ path: `${shots}/en-desktop-loan-accepted.png`, fullPage: true })
  })

  let added = ''
  await step('add a thing: the demo puts in a photo, and the AI fills in the form from it', async () => {
    await go(`/items/new?community=sadova-12`)
    await page.locator('[role=group][aria-labelledby=photos] ul img').waitFor()
    await page.getByText('We added a sample photo for you').waitFor()
    await page.getByText("AI filled this in from your photos. Check that it's right.").waitFor({ timeout: 10000 })
    await page.waitForTimeout(2000)
    added = await page.locator('#title').inputValue()
    if (!SAMPLE_TITLES.includes(added)) throw new Error(`the AI wrote "${added}", which is not about a sample photo`)
    if (!(await page.locator('#description').inputValue())) throw new Error('no description')
    await page.screenshot({ path: `${shots}/en-desktop-add-thing-ai.png`, fullPage: true })
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page.waitForURL(/\/items\/[0-9a-f-]{36}$/)
    await page.getByRole('heading', { name: added }).waitFor()
    if (await page.getByText('We added a sample photo for you').count()) throw new Error('note stays after leaving')
  })

  await step('the new thing is on the shelf and in my things', async () => {
    await go(`/c/sadova-12?q=${encodeURIComponent(added.split(' ')[0])}`)
    await page.getByText(added).first().waitFor()
    await go(`/items`)
    await page.getByText(added).first().waitFor()
  })

  await step('another visit to "Add a thing" brings another photo', async () => {
    await go(`/items/new`)
    await page.getByText("AI filled this in from your photos. Check that it's right.").waitFor({ timeout: 10000 })
    await page.waitForTimeout(2000)
    const second = await page.locator('#title').inputValue()
    if (!SAMPLE_TITLES.includes(second) || second === added) throw new Error(`got "${second}" after "${added}"`)
  })

  await step("the visitor's own photos get the general answer", async () => {
    const title = await page.evaluate(async (bytes) => {
      const body = new FormData()
      body.append('file', new File([new Uint8Array(bytes)], 'my-photo.webp', { type: 'image/webp' }))
      const photo = await (await fetch('/api/photos', { method: 'POST', body })).json()
      const answer = await fetch('/api/items/suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photos: [photo.id], language: 'en' }),
      })
      return (await answer.json()).title
    }, [...readFileSync(resolve(frontend, 'public/demo-photos/tent.webp'))])
    if (title !== 'Folding camping chair') throw new Error(`got "${title}"`)
  })

  await step('ask the community', async () => {
    await go(`/c/sadova-12/requests/new?title=Projector`)
    await page.getByRole('button', { name: 'Ask everyone' }).click()
    await page.waitForURL(/\/requests\/[0-9a-f-]{36}$/)
    await page.getByText('It might fit').first().waitFor()
  })

  await step('settings', async () => {
    await go(`/settings`)
    await page.getByRole('button', { name: 'Connect Telegram' }).click()
    await page.getByText('Disconnect Telegram').waitFor({ timeout: 8000 })
  })

  await step('change a role', async () => {
    await go(`/c/sadova-12/people`)
    await page.getByRole('button', { name: 'What to do with Taras Bondar' }).click()
    await page.getByRole('menuitem', { name: 'Make admin' }).click()
    await page.locator('li', { hasText: 'Taras Bondar' }).getByText('Admin').waitFor()
  })

  await step('join through an invite', async () => {
    await go(`/join/book-club`)
    await page.getByRole('button').filter({ hasText: /Join/ }).first().click()
    await page.waitForURL(/\/c\/book-club/)
    await page.getByText('Reading lamp').first().waitFor()
  })

  await step('help is offered, not lent', async () => {
    await go(`/items/${taxAdvice}`)
    await page.getByText('This is help, not a thing to borrow.').waitFor()
    await page.getByRole('link', { name: 'WhatsApp' }).waitFor()
    if (await page.getByRole('button', { name: 'Ask to borrow' }).count()) throw new Error('borrow form on help')
  })

  await step('without contacts, Komora asks for them before borrowing', async () => {
    await go('/settings')
    await page.getByLabel('Phone').fill('')
    await page.getByLabel('Telegram username').fill('')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('status').filter({ hasText: 'Saved' }).waitFor()
    await go(`/items/${drill}`)
    await page.getByText('before you lend or borrow, add how people can reach you').waitFor()
    await page.getByLabel('Telegram username').fill('@olena_koval_demo')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('button', { name: 'Ask to borrow' }).waitFor()
  })

  await step('the logo leads home, and from there to the communities', async () => {
    await go('/loans')
    await page.getByRole('banner').getByRole('link').first().click()
    await page.waitForURL(`${base}/`)
    await page.getByRole('heading', { name: 'How it works' }).waitFor()
    await page.getByRole('link', { name: 'Open your communities' }).first().click()
    await page.waitForURL(/\/communities$/)
    await page.getByRole('heading', { name: 'Your communities' }).waitFor()
    await page.getByRole('link', { name: /12 Sadova Street/ }).waitFor()
  })

  await step('sign out keeps the visitor in', async () => {
    await go(`/`)
    await page.getByRole('button', { name: 'Your account' }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await page.getByText('You stay signed in as Olena').waitFor()
    await page.getByRole('heading', { level: 1 }).first().waitFor()
  })

  await step('notifications', async () => {
    await go(`/notifications`)
    await page.getByText('wants to borrow it').first().waitFor()
  })
  await context.close()
}

await browser.close()
if (problems.length) {
  console.log(`${problems.length} problems:\n${problems.join('\n')}`)
  process.exit(1)
}
console.log(`All fine. Screenshots in ${shots}`)
