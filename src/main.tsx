import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { translate } from './i18n'
import { loadContent } from './lib/content'
import { addReview, allReviews, loadSettings, removeReview, saveSettings } from './lib/db'
import type { Step } from './lib/session'
import { useChineseVoice } from './lib/speech'
import { apply, replay } from './lib/srs'
import type { Review, Settings } from './lib/types'
import './style.css'
import { AppContext, type App } from './ui/app-context'
import { Books } from './ui/Books'
import { Home } from './ui/Home'
import { Progress } from './ui/Progress'
import { Session } from './ui/Session'
import { Speak } from './ui/Speak'
import { Words } from './ui/Words'

const PAGES = ['today', 'speak', 'words', 'book', 'progress'] as const
type Page = (typeof PAGES)[number]

function Root() {
  const [content, setContent] = useState<Awaited<ReturnType<typeof loadContent>> | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [cards, setCards] = useState<App['cards']>(new Map())
  const [settings, setSettingsState] = useState(loadSettings)
  const [failed, setFailed] = useState(false)
  const [page, setPage] = useState<Page>('today')
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [talk, setTalk] = useState<string | null>(null)
  const voice = useChineseVoice()
  const t = useMemo(() => translate(settings.lang), [settings.lang])

  const reload = useCallback(async () => {
    const all = await allReviews()
    setReviews(all)
    setCards(replay(all))
  }, [])

  useEffect(() => {
    Promise.all([loadContent(), reload()])
      .then(([loaded]) => setContent(loaded))
      .catch(() => setFailed(true))
  }, [reload])
  useEffect(() => { document.documentElement.lang = settings.lang }, [settings.lang])

  // Refresh "today" when the app is looked at again on a later day.
  const [, tick] = useState(0)
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') tick((n) => n + 1) }
    document.addEventListener('visibilitychange', wake)
    return () => document.removeEventListener('visibilitychange', wake)
  }, [])

  const record = useCallback(async (r: Review) => {
    await addReview(r)
    setReviews((all) => [...all, r])
    setCards((m) => new Map(m).set(r.card, apply(m.get(r.card), r)))
    void navigator.storage?.persist?.()
  }, [])
  const unrecord = useCallback(async (id: string) => {
    await removeReview(id)
    await reload()
  }, [reload])
  const setSettings = useCallback((s: Settings) => { saveSettings(s); setSettingsState(s) }, [])
  const end = useCallback(() => setSteps(null), [])

  const app = useMemo<App | null>(
    () => content && {
      ...content, t, reviews, cards, settings, voice, setSettings, record, unrecord, reload,
      byId: new Map(content.pack.words.map((w) => [w.id, w])),
      byHanzi: new Map(content.pack.words.map((w) => [w.hanzi, w] as const).reverse()),
    },
    [content, t, reviews, cards, settings, voice, setSettings, record, unrecord, reload],
  )

  if (failed) {
    return (
      <main className="empty">
        <p role="alert">{t('loadError')}</p>
        <button type="button" className="main" onClick={() => location.reload()}>{t('reload')}</button>
      </main>
    )
  }
  if (!app) return null
  return (
    <AppContext value={app}>
      {steps ? (
        <Session steps={steps} onEnd={end} />
      ) : (
        <div className="shell">
          <nav className="nav">
            {PAGES.map((p) => (
              <button type="button" key={p} aria-current={p === page ? 'page' : undefined} onClick={() => { setPage(p); setTalk(null); window.scrollTo(0, 0) }}>{t(p)}</button>
            ))}
          </nav>
          {page === 'today' && <Home onStart={setSteps} onSpeak={(id) => { setTalk(id); setPage('speak') }} />}
          {page === 'speak' && <Speak open={talk} onOpen={setTalk} />}
          {page === 'words' && <Words />}
          {page === 'book' && <Books />}
          {page === 'progress' && <Progress />}
        </div>
      )}
    </AppContext>
  )
}

// Browsers keep separate data for localhost and 127.0.0.1. Always use the latter,
// otherwise a learner's history seems to vanish.
if (import.meta.env.PROD && location.hostname === 'localhost') location.hostname = '127.0.0.1'

createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
