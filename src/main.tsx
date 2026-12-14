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
import { English } from './ui/English'
import { Home } from './ui/Home'
import { Session } from './ui/Session'
import { Speak } from './ui/Speak'
import { Words } from './ui/Words'
import { Writing } from './ui/Writing'

const PAGES = ['today', 'speak', 'writing', 'words'] as const
type Page = (typeof PAGES)[number]
const PAGE_ZH: Record<Page, string> = { today: '今天', speak: '口语', writing: '写字', words: '词汇' }
type Track = 'zh' | 'en'
const TRACK_KEY = 'twotongues.track'

function Root() {
  const [content, setContent] = useState<Awaited<ReturnType<typeof loadContent>> | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [cards, setCards] = useState<App['cards']>(new Map())
  const [settings, setSettingsState] = useState(loadSettings)
  const [failed, setFailed] = useState(false)
  const [page, setPage] = useState<Page>('today')
  const [track, setTrackState] = useState<Track>(() => {
    try { return localStorage.getItem(TRACK_KEY) === 'en' ? 'en' : 'zh' } catch { return 'zh' }
  })
  const setTrack = (next: Track) => {
    setTrackState(next)
    setTalk(null)
    setChar(null)
    window.scrollTo(0, 0)
    try { localStorage.setItem(TRACK_KEY, next) } catch { /* ignore */ }
  }
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [talk, setTalk] = useState<string | null>(null)
  const [char, setChar] = useState<string | null>(null)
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
          <header className="topbar">
            <div className="track-switch" role="group" aria-label={t('language')}>
              <button type="button" aria-pressed={track === 'zh'} onClick={() => setTrack('zh')}>
                <span lang="zh-CN">中文</span>
                <small>Chinese</small>
              </button>
              <button type="button" aria-pressed={track === 'en'} onClick={() => setTrack('en')}>
                <span>English</span>
                <small lang="zh-CN">英语</small>
              </button>
            </div>
            {track === 'zh' && (
              <nav className="nav">
                {PAGES.map((p) => (
                  <button type="button" key={p} className="nav-bi" aria-current={p === page ? 'page' : undefined} onClick={() => { setPage(p); setTalk(null); setChar(null); window.scrollTo(0, 0) }}>
                    <span lang="zh-CN">{PAGE_ZH[p]}</span>
                    <small>{t(p)}</small>
                  </button>
                ))}
              </nav>
            )}
          </header>
          {track === 'en' ? (
            <English />
          ) : (
            <>
              {page === 'today' && <Home onStart={setSteps} onSpeak={(id) => { setTalk(id); setPage('speak') }} />}
              {page === 'speak' && <Speak open={talk} onOpen={setTalk} />}
              {page === 'writing' && <Writing open={char} onOpen={setChar} />}
              {page === 'words' && <Words onWrite={(c) => { setChar(c); setPage('writing') }} />}
            </>
          )}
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
