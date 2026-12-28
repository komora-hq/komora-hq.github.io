import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { sampleAdded } from './autophoto'

const REPOSITORY = 'https://github.com/komora-hq/komora'

const TEXTS = {
  en: {
    demo: 'Demo',
    text: 'The people and things here are made up. Nothing is saved: everything starts again when you reload the page.',
    short: 'Made-up people and things. Nothing is saved.',
    link: 'Komora on GitHub',
    signedOut: 'You stay signed in as Olena in the demo.',
    sample: 'We added a sample photo for you, and the AI fills in the form from it. Remove it, or add photos of your own.',
  },
  uk: {
    demo: 'Демо',
    text: 'Люди й речі тут вигадані. Нічого не зберігається: після перезавантаження сторінки все почнеться знову.',
    short: 'Вигадані люди й речі. Нічого не зберігається.',
    link: 'Комора на GitHub',
    signedOut: 'У демо ви залишаєтеся в обліковому записі Олени.',
    sample: 'Ми додали фото-приклад, і ШІ заповнює форму за ним. Його можна прибрати або додати власні фото.',
  },
}

/** Always at the top of the page, in the visitor's language. */
export function Banner({ signedOut }: { signedOut: boolean }) {
  const { i18n } = useTranslation()
  const texts = i18n.language?.startsWith('uk') ? TEXTS.uk : TEXTS.en
  const [showNote, setShowNote] = useState(signedOut)
  const showSample = useSyncExternalStore(sampleAdded.subscribe, sampleAdded.get)
  useEffect(() => {
    if (!showNote) return
    const timer = setTimeout(() => setShowNote(false), 8000)
    return () => clearTimeout(timer)
  }, [showNote])
  return (
    <div
      role="note"
      className="sticky top-0 z-50 bg-sun px-4 py-1.5 text-center text-sm text-[oklch(0.25_0.045_265)]"
    >
      <span className="mr-2 rounded bg-[oklch(0.25_0.045_265)] px-1.5 py-0.5 text-xs font-semibold tracking-wide text-sun uppercase">
        {texts.demo}
      </span>
      <span className="hidden sm:inline">{texts.text}</span>
      <span className="sm:hidden">{texts.short}</span>{' '}
      {showNote && <strong className="font-semibold">{texts.signedOut} </strong>}
      <a
        href={REPOSITORY}
        target="_blank"
        rel="noreferrer"
        className="font-medium whitespace-nowrap underline underline-offset-2"
      >
        {texts.link}
      </a>
      {showSample && (
        <p role="status" className="mt-1 border-t border-[oklch(0.25_0.045_265)]/20 pt-1 font-medium">
          {texts.sample}
        </p>
      )}
    </div>
  )
}
