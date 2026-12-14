import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MAX_SESSION_SECONDS,
  SCENARIOS,
  WARN_REMAINING_SECONDS,
  type ChatScenario,
} from '../lib/chat-scenarios'
import {
  checkLiveStatus,
  explainSentence,
  startLiveChat,
  type LiveAvailability,
  type LiveClientError,
  type LiveExplain,
  type LivePhase,
  type LiveSessionHandle,
} from '../lib/live'
import { segmentLocalPinyin } from '../lib/pcm'
import { useApp } from './app-context'
import { both } from './Hanzi'

const CONSENT_KEY = 'twotongues.live.consent'

type ChatEntry = {
  id: string
  who: 'ai' | 'user'
  zh: string
  done: boolean
  explain?: LiveExplain | null
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function notifyBackground(body: string) {
  if (typeof document === 'undefined' || !document.hidden) return
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  try {
    new Notification('TwoTongues', { body })
  } catch {
    // Ignore notification restrictions.
  }
}

function errorKey(code: LiveClientError) {
  switch (code) {
    case 'mic_denied': return 'chatErrMic' as const
    case 'missing_key':
    case 'invalid_key': return 'chatErrKey' as const
    case 'quota': return 'chatErrQuota' as const
    case 'network': return 'chatErrNet' as const
    case 'idle_timeout': return 'chatErrIdle' as const
    case 'time_limit': return 'chatErrLimit' as const
    default: return 'chatErrGeneric' as const
  }
}

function ChatLineText({ zh, pinyinOn, explain }: { zh: string; pinyinOn: boolean; explain?: LiveExplain | null }) {
  const { byHanzi } = useApp()
  const local = useMemo(() => segmentLocalPinyin(zh, byHanzi), [zh, byHanzi])

  if (!pinyinOn) {
    return <span className="line" lang="zh-CN">{zh}</span>
  }

  if (local.complete || !explain?.pinyin) {
    return (
      <span className="line" lang="zh-CN">
        {local.tokens.map((tok, i) => (
          <span key={i} className="tok">
            <small>{tok.py ?? '\u00a0'}</small>
            {tok.text}
          </span>
        ))}
      </span>
    )
  }

  return (
    <span className="line chat-fallback" lang="zh-CN">
      <small className="py">{explain.pinyin}</small>
      <span>{zh}</span>
    </span>
  )
}

function ChatPicker({ onPick }: { onPick: (scenario: ChatScenario) => void }) {
  const { t, settings } = useApp()
  const [availability, setAvailability] = useState<LiveAvailability | null>(null)
  const [consentOpen, setConsentOpen] = useState(false)
  const [pendingScenario, setPendingScenario] = useState<ChatScenario | null>(null)

  const refreshAvailability = () => {
    void checkLiveStatus().then(setAvailability)
  }

  useEffect(() => {
    refreshAvailability()
  }, [])

  if (availability === null || availability === 'unavailable') return null

  const launchScenario = (picked: ChatScenario) => {
    let accepted = false
    try { accepted = localStorage.getItem(CONSENT_KEY) === '1' } catch {}
    if (!accepted) {
      setPendingScenario(picked)
      setConsentOpen(true)
      return
    }
    onPick(picked)
  }

  const acceptConsent = () => {
    try { localStorage.setItem(CONSENT_KEY, '1') } catch {}
    const picked = pendingScenario
    setConsentOpen(false)
    setPendingScenario(null)
    if (picked) onPick(picked)
  }

  return (
    <section className="chat-section">
      <h1>{t('chatTitle')}</h1>
      <p className="note">{t('chatNote')}</p>

      {availability === 'no_key' ? (
        <div className="chat-setup">
          <h2>{t('chatNeedKeyTitle')}</h2>
          <p className="note">{t('chatNeedKeyBody')}</p>
          <div className="row">
            <a className="ghost" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>
            <button type="button" className="main" onClick={refreshAvailability}>{t('chatCheckAgain')}</button>
          </div>
        </div>
      ) : (
        <ol className="talks chat-scenarios">
          {SCENARIOS.map((s, idx) => (
            <li key={s.id}>
              <button type="button" onClick={() => launchScenario(s)}>
                <span className="num">{idx + 1}</span>
                <span className="first">
                  <span lang="zh-CN">{s.openerZh}</span>
                  {both(s.openerVi, s.openerEn, settings.lang).map(([lang, text]) => (
                    <small key={lang} lang={lang}>{text}</small>
                  ))}
                </span>
                <span className="facts">
                  <span className="st stKnown">{settings.lang === 'vi' ? s.titleVi : s.titleEn}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {consentOpen && (
        <dialog open aria-modal="true" className="chat-consent">
          <h2>{t('chatConsentTitle')}</h2>
          <p className="note">{t('chatConsentBody')}</p>
          <p className="note">{t('chatHeadphoneTip')}</p>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => { setConsentOpen(false); setPendingScenario(null) }}>
              {t('chatConsentCancel')}
            </button>
            <button type="button" className="main" onClick={acceptConsent}>
              {t('chatConsentAccept')}
            </button>
          </div>
        </dialog>
      )}
    </section>
  )
}

function ChatSession({ scenario, onBack }: { scenario: ChatScenario; onBack: () => void }) {
  const { t, cards, pack, settings } = useApp()
  const [phase, setPhase] = useState<LivePhase>('connecting')
  const [muted, setMuted] = useState(false)
  const [remaining, setRemaining] = useState(MAX_SESSION_SECONDS)
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [ended, setEnded] = useState(false)
  const [error, setError] = useState<LiveClientError | null>(null)
  const [showPinyin, setShowPinyin] = useState(true)
  const [showTr, setShowTr] = useState(true)

  const handleRef = useRef<LiveSessionHandle | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const explainedIds = useRef(new Set<string>())

  const learnedWords = useMemo(() => {
    return pack.words
      .filter((w) => cards.has(w.id))
      .sort((a, b) => {
        const ta = cards.get(a.id)?.card.last_review?.getTime() ?? 0
        const tb = cards.get(b.id)?.card.last_review?.getTime() ?? 0
        return tb - ta
      })
      .map((w) => w.hanzi)
      .filter((hz, i, arr) => arr.indexOf(hz) === i)
      .slice(0, 120)
  }, [pack.words, cards])

  // Start and cleanly tear down a Live session (StrictMode-safe via AbortController).
  useEffect(() => {
    const controller = new AbortController()
    let alive = true

    setEnded(false)
    setError(null)
    setMuted(false)
    setEntries([])
    setRemaining(MAX_SESSION_SECONDS)
    setPhase('connecting')
    explainedIds.current.clear()

    void startLiveChat({
      scenarioId: scenario.id,
      learnedWords,
      signal: controller.signal,
      callbacks: {
        onPhase: (p) => alive && setPhase(p),
        onRemaining: (sec) => {
          if (!alive) return
          setRemaining(sec)
          if (sec === WARN_REMAINING_SECONDS) notifyBackground(t('chatOneMinLeft'))
        },
        onUserTranscript: (text) => {
          if (!alive) return
          setEntries((prev) => {
            const last = prev.at(-1)
            if (last && last.who === 'user' && !last.done) {
              return [...prev.slice(0, -1), { ...last, zh: text }]
            }
            return [...prev, { id: `u-${Date.now()}-${prev.length}`, who: 'user', zh: text, done: false }]
          })
        },
        onAiTranscript: (text, done) => {
          if (!alive) return
          setEntries((prev) => {
            const closedPrev = prev.map((item) => (item.who === 'user' && !item.done ? { ...item, done: true } : item))
            const last = closedPrev.at(-1)
            if (last && last.who === 'ai' && !last.done) {
              return [...closedPrev.slice(0, -1), { ...last, zh: text, done }]
            }
            return [...closedPrev, { id: `a-${Date.now()}-${closedPrev.length}`, who: 'ai', zh: text, done }]
          })
        },
        onEnded: (reason) => {
          if (!alive) return
          setEnded(true)
          if (reason) {
            setError(reason)
            if (reason === 'time_limit') notifyBackground(t('chatErrLimit'))
          }
        },
      },
    }).then((handle) => {
      if (!alive || controller.signal.aborted) {
        handle.close()
      } else {
        handleRef.current = handle
      }
    })

    return () => {
      alive = false
      controller.abort()
      handleRef.current?.close()
      handleRef.current = null
    }
    // Intentionally omit `learnedWords` so card state changes do not restart a live call mid-turn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario])

  useEffect(() => {
    for (const item of entries) {
      if (item.explain !== undefined || explainedIds.current.has(item.id)) continue
      if (!item.done && item.who === 'ai') continue
      if (!item.zh.trim()) continue
      explainedIds.current.add(item.id)
      void explainSentence(item.zh).then((res) => {
        setEntries((prev) => prev.map((e) => (e.id === item.id ? { ...e, explain: res } : e)))
      })
    }
  }, [entries])

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [entries.length])

  const leaveChat = () => {
    handleRef.current?.close()
    handleRef.current = null
    onBack()
  }

  const finishNow = () => {
    handleRef.current?.close()
    handleRef.current = null
    setEnded(true)
  }

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    handleRef.current?.setMuted(next)
  }

  const statusLabel = ended
    ? t('chatEnded')
    : phase === 'connecting'
      ? t('chatConnecting')
      : phase === 'speaking'
        ? t('chatSpeaking')
        : phase === 'muted'
          ? t('chatMuted')
          : t('chatListening')

  return (
    <main className="talk chat-view">
      <div className="bar">
        <button type="button" className="quiet" onClick={leaveChat}>{t('back')}</button>
        <h1>{settings.lang === 'vi' ? scenario.titleVi : scenario.titleEn}</h1>
        <span className={`chat-timer${!ended && remaining <= WARN_REMAINING_SECONDS ? ' warn' : ''}`} aria-live="off">{formatClock(remaining)}</span>
      </div>

      <div className="chat-status-row">
        <span className={`chat-badge ${ended ? 'done' : phase}`}>{statusLabel}</span>
        {!ended && remaining <= WARN_REMAINING_SECONDS && (
          <span className="alert" role="status">{t('chatOneMinLeft')}</span>
        )}
      </div>

      <p className="note">{t('chatHeadphoneTip')}</p>
      {error && <p className="alert" role="alert">{t(errorKey(error))}</p>}

      <div className="toggles">
        <label><input type="checkbox" checked={showPinyin} onChange={(e) => setShowPinyin(e.target.checked)} />{t('pinyin')}</label>
        <label><input type="checkbox" checked={showTr} onChange={(e) => setShowTr(e.target.checked)} />{t('english')}</label>
      </div>

      <ol className="lines" ref={listRef}>
        {entries.map((item) => (
          <li key={item.id} className={item.who === 'user' ? 'me' : ''}>
            <div className="chat-msg">
              <span className="who">{t(item.who === 'ai' ? 'chatAiLabel' : 'chatYouLabel')}</span>
              <span className="said">
                <ChatLineText zh={item.zh} pinyinOn={showPinyin} explain={item.explain} />
                {showTr && item.explain && both(item.explain.vi, item.explain.en, settings.lang).map(([lang, text], n) => (
                  <span key={lang} className={n ? 'tr second' : 'tr'} lang={lang}>{text}</span>
                ))}
                {item.who === 'user' && <small className="chat-asr">{t('chatAsrNote')}</small>}
              </span>
            </div>
          </li>
        ))}
      </ol>

      <footer className="actions">
        {!ended ? (
          <>
            <button type="button" className={muted ? 'ghost' : 'mic on'} disabled={phase === 'connecting'} onClick={toggleMute}>
              {t(muted ? 'chatUnmute' : 'chatMute')}
            </button>
            <button type="button" className="ghost" disabled={phase === 'connecting'} onClick={() => handleRef.current?.askSlower()}>
              {t('chatSlower')}
            </button>
            <button type="button" className="ghost" onClick={finishNow}>
              {t('chatEnd')}
            </button>
          </>
        ) : (
          <button type="button" className="main" onClick={leaveChat}>
            {t('chatNew')}
          </button>
        )}
      </footer>
    </main>
  )
}

export function Chat({ scenario, onPick, onBack }: { scenario: ChatScenario | null; onPick: (s: ChatScenario) => void; onBack: () => void }) {
  if (scenario) return <ChatSession key={scenario.id} scenario={scenario} onBack={onBack} />
  return <ChatPicker onPick={onPick} />
}
