/**
 * Puts the pretend server in place. This module runs before any of the app's own modules, so that
 * the app's API client only ever sees the replaced fetch.
 */
import { PHOTO_FILES } from './data'
import { answer } from './fake-api'

const realFetch = window.fetch.bind(window)

window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init)
  const url = new URL(request.url)
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return answer(request)
  return realFetch(input, init)
}

// Photos are shown with <img src="/api/photos/<id>/<size>">, which fetch does not see. Point
// those at the sample files, or at what the visitor uploaded, before the browser loads them.

const PHOTO = /^(?:https?:\/\/[^/]+)?\/api\/photos\/([^/]+)\/(?:small|large)$/

function photoFile(value: string) {
  const id = PHOTO.exec(value)?.[1]
  return (id && PHOTO_FILES[id]) || value
}

const setAttribute = Element.prototype.setAttribute
Element.prototype.setAttribute = function (name: string, value: string) {
  if (this instanceof HTMLImageElement && name.toLowerCase() === 'src') {
    value = photoFile(String(value))
  }
  setAttribute.call(this, name, value)
}

const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!
Object.defineProperty(HTMLImageElement.prototype, 'src', {
  ...src,
  set(value: string) {
    src.set!.call(this, photoFile(String(value)))
  },
})

// Signing out reloads the page with this mark. The visitor stays signed in, and gets a note.
// This happens here, before the app's router reads the address.
const address = new URL(location.href)
export const signedOut = address.searchParams.get('demo') === 'signed-out'
if (signedOut) {
  address.searchParams.delete('demo')
  history.replaceState(null, '', address.pathname + address.search + address.hash)
}
