/**
 * On "Add a thing", the demo puts in a sample photo by itself and presses "Fill in from photos",
 * so that visitors see the AI fill in the form without looking for a photo of their own.
 *
 * It goes through the page like a visitor would: the photo is set on the app's own file input,
 * and the app uploads it and shows it as usual. The pretend server recognises the sample by its
 * file name, and answers with what is in that photo.
 */
import i18next from 'i18next'
import { SAMPLE_GUESSES } from './data'

const PAGE = '/items/new'
const SAMPLES = Object.keys(SAMPLE_GUESSES)
let next = Math.floor(Math.random() * SAMPLES.length) // Another photo on each visit to the page.

type Stage = 'waiting' | 'uploading' | 'looking' | 'done'
let visit: { stage: Stage } | null = null

// Whether a sample photo was put in on this visit, for the note in the banner.
let added = false
const listeners = new Set<() => void>()

function setAdded(value: boolean) {
  if (added === value) return
  added = value
  for (const listener of listeners) listener()
}

export const sampleAdded = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  get: () => added,
}

async function putIn(input: HTMLInputElement, current: { stage: Stage }) {
  const name = SAMPLES[next++ % SAMPLES.length]
  const response = await fetch(`/demo-photos/${name}.webp`)
  const file = new File([await response.blob()], `demo-sample-${name}.webp`, { type: 'image/webp' })
  if (visit !== current || !input.isConnected) return // The visitor has moved on.
  const files = new DataTransfer()
  files.items.add(file)
  input.files = files.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
  current.stage = 'looking'
  setAdded(true)
}

function fillInButton() {
  const label = i18next.t('itemForm.fillIn')
  return [...document.querySelectorAll<HTMLButtonElement>('main form button')].find((button) =>
    button.textContent?.includes(label),
  )
}

function check() {
  if (location.pathname !== PAGE) {
    visit = null
    setAdded(false)
    return
  }
  visit ??= { stage: 'waiting' }
  if (visit.stage === 'waiting') {
    const input = document.querySelector<HTMLInputElement>('#add-photos')
    if (!input || input.disabled) return
    // Only on an empty form: never on top of photos the visitor chose.
    if (input.closest('[role=group]')?.querySelector('ul img')) {
      visit.stage = 'done'
      return
    }
    visit.stage = 'uploading'
    putIn(input, visit).catch(() => {
      if (visit) visit.stage = 'done'
    })
  } else if (visit.stage === 'looking') {
    const button = fillInButton()
    if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true') {
      visit.stage = 'done'
      button.click()
    }
  }
}

new MutationObserver(check).observe(document.body, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['disabled', 'aria-disabled'],
})
