import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { hush, speakEnglish, useEnglishVoice } from '../lib/speech'
import {
  calcAccuracy,
  calcWpm,
  checkTyping,
  hasVietnameseDiacritics,
  loadTypingProgress,
  normalizeSpaces,
  pickSessionItems,
  qualifiesForRecord,
  saveTypingProgress,
  type CheckResult,
  type EnglishSentence,
  type TypingGroup,
  type TypingMode,
  type TypingProgress,
} from '../lib/typing'
import { useApp } from './app-context'

const PREF_KEY = 'twotongues.typingPrefs'
const GROUPS: TypingGroup[] = ['short', 'medium', 'long']
const MODES: TypingMode[] = ['dictation', 'translate', 'speed']
const ROUND_SIZE = 10

type PracticeItem = {
  id: string
  en: string
  vi?: string
  group?: TypingGroup
}

type QueueEntry = {
  item: PracticeItem
  isRetry: boolean
}

type RoundResult = {
  firstTryOk: number
  total: number
  stillNeed: PracticeItem[]
  wpmList: number[]
}

let cachedEnglish: EnglishSentence[] | null = null

export async function fetchEnglishSentences(): Promise<EnglishSentence[]> {
  if (cachedEnglish) return cachedEnglish
  const res = await fetch('/content/english.json')
  if (!res.ok) throw new Error(`english.json: ${res.status}`)
  const data = (await res.json()) as EnglishSentence[]
  cachedEnglish = data
  return data
}

function loadPrefs(): { mode: TypingMode; group: TypingGroup } {
  try {
    const raw = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as { mode?: TypingMode; group?: TypingGroup }
    return {
      mode: MODES.includes(raw.mode as TypingMode) ? raw.mode! : 'dictation',
      group: GROUPS.includes(raw.group as TypingGroup) ? raw.group! : 'short',
    }
  } catch {
    return { mode: 'dictation', group: 'short' }
  }
}

export function EnglishTyping() {
  const { t, pack } = useApp()
  const enVoice = useEnglishVoice()
  const [sentences, setSentences] = useState<EnglishSentence[] | null>(cachedEnglish)
  const [loadErr, setLoadErr] = useState(false)
  const [prefs, setPrefs] = useState(loadPrefs)
  const [progress, setProgress] = useState<TypingProgress>(loadTypingProgress)
  const [round, setRound] = useState<{ mode: TypingMode; group: TypingGroup; items: PracticeItem[] } | null>(null)
  const [summary, setSummary] = useState<RoundResult | null>(null)

  const load = useCallback(() => {
    setLoadErr(false)
    fetchEnglishSentences()
      .then(setSentences)
      .catch(() => setLoadErr(true))
  }, [])

  useEffect(() => {
    if (!sentences) load()
  }, [sentences, load])

  useEffect(() => () => hush(), [])

  const updatePrefs = (next: Partial<{ mode: TypingMode; group: TypingGroup }>) => {
    const merged = { ...prefs, ...next }
    setPrefs(merged)
    try { localStorage.setItem(PREF_KEY, JSON.stringify(merged)) } catch { /* ignore */ }
  }

  const translatePool = useMemo<PracticeItem[]>(() => {
    const seenEn = new Set<string>()
    const seenId = new Set<string>()
    const out: PracticeItem[] = []
    for (const lvl of pack.levels) {
      if (lvl.level > 3) continue
      for (const w of lvl.words) {
        for (const id of w.sentences) {
          if (seenId.has(id)) continue
          seenId.add(id)
          const s = pack.sentences[id]
          if (!s?.vi || !s.en) continue
          const wordCount = s.en.trim().split(/\s+/).length
          if (wordCount < 6) continue
          const key = normalizeSpaces(s.en).toLowerCase()
          if (seenEn.has(key)) continue
          seenEn.add(key)
          out.push({ id: s.id, en: s.en, vi: s.vi })
        }
      }
    }
    return out
  }, [pack])

  if (loadErr) {
    return (
      <section className="stack">
        <p className="alert" role="alert">{t('tpLoadErr')}</p>
        <div><button type="button" className="main" onClick={load}>{t('tpRetryLoad')}</button></div>
      </section>
    )
  }

  if (!sentences) return null

  const startRound = () => {
    const pool: PracticeItem[] = prefs.mode === 'translate'
      ? translatePool
      : sentences.filter((s) => s.group === prefs.group).map((s) => ({ id: s.id, en: s.en, group: s.group }))
    const items = pickSessionItems(pool, progress, ROUND_SIZE)
    setSummary(null)
    setRound({ mode: prefs.mode, group: prefs.group, items })
  }

  const finishRound = (result: RoundResult, nextProgress: TypingProgress) => {
    hush()
    saveTypingProgress(nextProgress)
    setProgress(nextProgress)
    setRound(null)
    setSummary(result)
  }

  if (round) {
    if (!round.items.length) {
      return (
        <section className="stack">
          <p className="note">{t('tpEmptyPool')}</p>
          <div><button type="button" className="ghost" onClick={() => setRound(null)}>{t('back')}</button></div>
        </section>
      )
    }
    return (
      <TypingSession
        mode={round.mode}
        group={round.group}
        initialItems={round.items}
        progress={progress}
        enVoice={enVoice}
        onQuit={() => { hush(); setRound(null) }}
        onFinish={finishRound}
      />
    )
  }

  if (summary) {
    const avgWpm = summary.wpmList.length
      ? Math.round(summary.wpmList.reduce((a, b) => a + b, 0) / summary.wpmList.length)
      : null
    return (
      <section className="stack tp-summary" role="status">
        <h2>{t('tpDoneTitle')}</h2>
        <p className="tp-stat">{t('tpFirstTry', summary.firstTryOk, summary.total)}</p>
        {avgWpm !== null && <p className="tp-stat">{t('tpAvgSpeed', avgWpm)}</p>}
        {summary.stillNeed.length > 0 ? (
          <div>
            <p className="note">{t('tpStillNeed')}</p>
            <ul className="tp-need-list">
              {summary.stillNeed.map((s) => (
                <li key={s.id} lang="en">{s.en}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="good">{t('tpNoneNeed')}</p>
        )}
        <footer className="actions wrap">
          <button type="button" className="main" onClick={startRound}>{t('tpAnotherRound')}</button>
          <button type="button" className="ghost" onClick={() => setSummary(null)}>{t('tpChangeMode')}</button>
        </footer>
      </section>
    )
  }

  const bestWpm = progress.records[prefs.group]

  return (
    <section className="stack">
      <p className="note">{t('tpNote')}</p>

      {enVoice === false && (
        <p className="alert" role="status">{t('tpNoVoice')}</p>
      )}

      <div>
        <h2>{t('tpMode')}</h2>
        <div className="stages" role="group" aria-label={t('tpMode')}>
          {MODES.map((m) => (
            <button
              type="button"
              key={m}
              aria-pressed={prefs.mode === m}
              onClick={() => updatePrefs({ mode: m })}
            >
              {t(m === 'dictation' ? 'tpDictation' : m === 'translate' ? 'tpTranslate' : 'tpSpeed')}
            </button>
          ))}
        </div>
        <p className="note tp-desc">
          {t(prefs.mode === 'dictation' ? 'tpDictationDesc' : prefs.mode === 'translate' ? 'tpTranslateDesc' : 'tpSpeedDesc')}
        </p>
      </div>

      {prefs.mode !== 'translate' && (
        <div>
          <h2>{t('tpGroup')}</h2>
          <div className="units" role="group" aria-label={t('tpGroup')}>
            {GROUPS.map((g) => (
              <button
                type="button"
                key={g}
                className="tab"
                aria-pressed={prefs.group === g}
                onClick={() => updatePrefs({ group: g })}
              >
                {t(g === 'short' ? 'tpShort' : g === 'medium' ? 'tpMedium' : 'tpLong')}
              </button>
            ))}
          </div>
          {prefs.mode === 'speed' && (
            <p className="note">
              {bestWpm !== undefined ? t('tpSpeedRecord', bestWpm) : t('tpSpeedNoRecord')} {t('tpSpeedRule')}
            </p>
          )}
        </div>
      )}

      <div>
        <button type="button" className="main" onClick={startRound}>{t('tpStart')}</button>
      </div>
    </section>
  )
}

function TypingSession({
  mode,
  group,
  initialItems,
  progress,
  enVoice,
  onQuit,
  onFinish,
}: {
  mode: TypingMode
  group: TypingGroup
  initialItems: PracticeItem[]
  progress: TypingProgress
  enVoice: boolean | null
  onQuit: () => void
  onFinish: (result: RoundResult, nextProgress: TypingProgress) => void
}) {
  const { t } = useApp()
  const [queue, setQueue] = useState<QueueEntry[]>(() => initialItems.map((item) => ({ item, isRetry: false })))
  const [idx, setIdx] = useState(0)
  const [input, setInput] = useState('')
  const [checked, setChecked] = useState<CheckResult | null>(null)
  const [speedDone, setSpeedDone] = useState<{ wpm: number; accuracy: number; exact: boolean; newRecord: boolean } | null>(null)

  const firstTryOkRef = useRef(0)
  const requeuedIdsRef = useRef(new Set<string>())
  const stillNeedRef = useRef<PracticeItem[]>([])
  const wpmListRef = useRef<number[]>([])
  const bestRecordRef = useRef<number | undefined>(progress.records[group])

  // Speed mode timing & keystroke tracking
  const startMsRef = useRef<number | null>(null)
  const totalKeysRef = useRef(0)
  const correctKeysRef = useRef(0)

  const inputRef = useRef<HTMLTextAreaElement>(null)
  const entry = queue[idx]
  const current = entry.item

  useEffect(() => {
    setInput('')
    setChecked(null)
    setSpeedDone(null)
    startMsRef.current = null
    totalKeysRef.current = 0
    correctKeysRef.current = 0
    if (mode === 'dictation' && enVoice) {
      speakEnglish(current.en)
    }
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [idx, current.en, mode, enVoice])

  const recordOutcome = (ok: boolean, wpm?: number) => {
    if (wpm !== undefined) wpmListRef.current.push(wpm)
    if (!entry.isRetry) {
      if (ok) {
        firstTryOkRef.current++
      } else if (!requeuedIdsRef.current.has(current.id)) {
        requeuedIdsRef.current.add(current.id)
        setQueue((q) => [...q, { item: current, isRetry: true }])
        return
      }
    } else if (!ok) {
      stillNeedRef.current.push(current)
    }
  }

  const advance = (okForTranslate?: boolean) => {
    if (mode === 'translate' && okForTranslate !== undefined) {
      recordOutcome(okForTranslate)
    }
    const nextIdx = idx + 1
    // Check against queue length (if we just requeued, state hasn't flushed yet, so compute if requeued)
    const willRequeue = mode === 'translate' && okForTranslate === false && !entry.isRetry && !requeuedIdsRef.current.has(current.id)
    if (nextIdx >= queue.length && !willRequeue) {
      // Finalize round
      const seenSet = new Set(progress.seen)
      for (const it of initialItems) seenSet.add(it.id)
      const stillIds = new Set(stillNeedRef.current.map((s) => s.id))
      const initialIds = new Set(initialItems.map((s) => s.id))
      const nextRetry = [
        ...progress.retry.filter((id) => !initialIds.has(id)),
        ...stillIds,
      ]
      const nextRecords = { ...progress.records }
      if (bestRecordRef.current !== undefined) nextRecords[group] = bestRecordRef.current
      onFinish(
        {
          firstTryOk: firstTryOkRef.current,
          total: initialItems.length,
          stillNeed: stillNeedRef.current,
          wpmList: wpmListRef.current,
        },
        {
          retry: nextRetry,
          seen: [...seenSet],
          records: nextRecords,
        },
      )
      return
    }
    setIdx(nextIdx)
  }

  const submitDictation = () => {
    if (checked) {
      advance()
      return
    }
    const res = checkTyping(input, current.en, { expandContractions: false })
    setChecked(res)
    recordOutcome(res.correct)
  }

  const submitTranslate = () => {
    if (checked) return
    const res = checkTyping(input, current.en, { expandContractions: true })
    setChecked(res)
  }

  const finishSpeed = (typedValue: string, exact: boolean) => {
    const elapsed = startMsRef.current ? Date.now() - startMsRef.current : 0
    const wpm = calcWpm(typedValue.trim().length, elapsed)
    const accuracy = calcAccuracy(correctKeysRef.current, totalKeysRef.current)
    let isNewRecord = false
    if (qualifiesForRecord(true, exact, accuracy)) {
      if (bestRecordRef.current === undefined || wpm > bestRecordRef.current) {
        bestRecordRef.current = wpm
        isNewRecord = true
      }
    }
    setSpeedDone({ wpm, accuracy, exact, newRecord: isNewRecord })
    recordOutcome(exact, wpm)
  }

  const handleSpeedChange = (nextVal: string) => {
    if (speedDone) return
    if (startMsRef.current === null && nextVal.length > 0) {
      startMsRef.current = Date.now()
    }
    setInput(nextVal)
    const normTyped = nextVal.replace(/[’‘]/g, "'")
    const normTarget = current.en.replace(/[’‘]/g, "'")
    if (normTyped === normTarget) {
      finishSpeed(normTyped, true)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return

    if (mode === 'speed' && !speedDone) {
      if (e.key === 'Enter') {
        if (e.repeat) return
        e.preventDefault()
        const normTyped = normalizeSpaces(input)
        const normTarget = normalizeSpaces(current.en)
        finishSpeed(normTyped, normTyped === normTarget)
        return
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (startMsRef.current === null) startMsRef.current = Date.now()
        totalKeysRef.current++
        const expectedChar = current.en[input.length]
        const typedChar = e.key === '’' || e.key === '‘' ? "'" : e.key
        if (expectedChar !== undefined && typedChar === expectedChar) {
          correctKeysRef.current++
        }
      }
      return
    }

    if (e.key === 'Enter') {
      if (e.repeat) return
      e.preventDefault()
      if (mode === 'dictation') submitDictation()
      else if (mode === 'translate') {
        if (!checked) submitTranslate()
      } else if (mode === 'speed' && speedDone) {
        advance()
      }
    }
  }

  const hasVi = hasVietnameseDiacritics(input)

  return (
    <section className="stack tp-session">
      <div className="tp-topbar">
        <button type="button" className="quiet" onClick={onQuit}>{t('tpQuit')}</button>
        <span className="tp-counter">
          {t('tpSentenceOf', idx + 1, queue.length)}
          {entry.isRetry && <span className="tp-retry-badge">{t('tpRetryTag')}</span>}
        </span>
      </div>

      {mode === 'dictation' && (
        <div className="tp-prompt-box">
          <div className="listen">
            <button type="button" className="ghost" disabled={!enVoice} onClick={() => speakEnglish(current.en)}>
              {t('listen')}
            </button>
            <button type="button" className="ghost" disabled={!enVoice} onClick={() => speakEnglish(current.en, true)}>
              {t('slow')}
            </button>
          </div>
          <p className="note">{t('tpListenHint')}</p>
        </div>
      )}

      {mode === 'translate' && (
        <div className="tp-prompt-box">
          <p className="tp-vi-prompt" lang="vi">{current.vi}</p>
        </div>
      )}

      {mode === 'speed' && (
        <div className="tp-prompt-box">
          <p className="tp-speed-model" lang="en" aria-label={current.en}>
            {[...current.en].map((ch, i) => {
              const typed = input[i]?.replace(/[’‘]/g, "'")
              const cls = i < input.length
                ? (typed === ch ? 'tp-ch-ok' : 'tp-ch-bad')
                : i === input.length ? 'tp-ch-cur' : 'tp-ch-todo'
              return <span key={i} className={cls}>{ch}</span>
            })}
          </p>
          <p className="note">{t('tpSpeedHint')}</p>
        </div>
      )}

      <div className="tp-input-wrap">
        <textarea
          ref={inputRef}
          className="tp-input"
          rows={3}
          value={input}
          lang="en"
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          readOnly={Boolean(checked || speedDone)}
          placeholder={t('tpPlaceholder')}
          aria-label={t('tpPlaceholder')}
          onPaste={mode === 'speed' ? (e) => e.preventDefault() : undefined}
          onChange={(e) => {
            if (mode === 'speed') handleSpeedChange(e.target.value)
            else if (!checked) setInput(e.target.value)
          }}
          onKeyDown={handleKeyDown}
        />
        <p className="note tp-ime-hint">{t('tpImeHint')}</p>
        {hasVi && <p className="alert" role="alert">{t('tpImeWarn')}</p>}
      </div>

      {mode === 'dictation' && checked && (
        <div className="tp-feedback" role="status">
          {checked.correct ? (
            <p className="good">{t('tpAllRight')}</p>
          ) : (
            <ul className="tp-diff-list">
              {checked.diffs.filter((d) => d.kind !== 'ok').map((d, i) => (
                <li key={i} className="tp-diff-bad">
                  {d.kind === 'wrong' && t('tpDiffWrong', d.typed, d.target)}
                  {d.kind === 'missing' && t('tpDiffMissing', d.target)}
                  {d.kind === 'extra' && t('tpDiffExtra', d.typed)}
                </li>
              ))}
            </ul>
          )}
          {checked.caseOrPunct && <p className="note">{t('tpCasePunctNote')}</p>}
          <p className="tp-model-line">
            <span className="note">{t('tpModelSentence')} </span>
            <span lang="en">{current.en}</span>
          </p>
        </div>
      )}

      {mode === 'translate' && checked && (
        <div className="tp-feedback" role="status">
          <p className="note">{t('tpTranslateDiffNote')}</p>
          <p className="tp-model-line">
            <span className="note">{t('tpYourSentence')} </span>
            <span lang="en">
              {checked.diffs.filter((d) => d.kind !== 'missing').map((d, i) => (
                <span key={i} className={d.kind === 'ok' ? 'tp-w-ok' : 'tp-w-diff'}>
                  {d.typed}{' '}
                </span>
              ))}
            </span>
          </p>
          <p className="tp-model-line">
            <span className="note">{t('tpModelSentence')} </span>
            <span lang="en">{current.en}</span>
          </p>
        </div>
      )}

      {mode === 'speed' && speedDone && (
        <div className="tp-feedback" role="status">
          <p className="tp-stat">
            {t('tpWpm', speedDone.wpm)} · {t('tpAccuracy', speedDone.accuracy)}
            {speedDone.newRecord && <strong className="good"> · {t('tpSpeedNewRecord')}</strong>}
          </p>
          {!speedDone.exact && <p className="note">{t('tpSpeedRule')}</p>}
        </div>
      )}

      <footer className="actions wrap">
        {mode === 'dictation' && (
          <button type="button" className="main" onClick={submitDictation}>
            {checked ? t('tpNext') : t('tpCheck')}
          </button>
        )}
        {mode === 'translate' && !checked && (
          <button type="button" className="main" onClick={submitTranslate}>
            {t('tpCheck')}
          </button>
        )}
        {mode === 'translate' && checked && (
          <>
            <button type="button" className="main" onClick={() => advance(true)}>{t('tpLooksGood')}</button>
            <button type="button" className="ghost" onClick={() => advance(false)}>{t('tpNeedPractice')}</button>
          </>
        )}
        {mode === 'speed' && speedDone && (
          <button type="button" className="main" onClick={() => advance()}>
            {t('tpNext')}
          </button>
        )}
      </footer>
    </section>
  )
}
