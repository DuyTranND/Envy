import { useEffect, useMemo, useRef, useState } from 'react'
import { wordPinyin } from '../lib/pinyin'
import type { Word } from '../lib/types'
import { useApp } from './app-context'
import { both, Listen } from './Hanzi'

/** Converts numbered syllables (["nu:3", "er2"]) into keyboard Pinyin ("nver").
 *  On standard Pinyin keyboards, ü (u:) is typed with the `v` key. */
export function keyPinyin(syl: string[]): string {
  return syl
    .map((s) => s.toLowerCase().replace(/[1-5]/g, '').replace(/u:/g, 'v').replace(/ü/g, 'v'))
    .join('')
}

function initialsOf(syl: string[]): string {
  return syl
    .map((s) => s.toLowerCase().replace(/[1-5]/g, '')[0] ?? '')
    .join('')
}

type Entry = {
  word: Word
  keys: string
  initials: string
  level: number
}

export function ChineseTyping() {
  const { t, pack, settings } = useApp()
  const [level, setLevel] = useState(() => pack.levels[0]?.level ?? 1)
  const [showHint, setShowHint] = useState(true)
  const [typed, setTyped] = useState('')
  const [index, setIndex] = useState(0)
  const [doneCount, setDoneCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const allEntries = useMemo<Entry[]>(() => {
    const out: Entry[] = []
    for (const lvl of pack.levels) {
      for (const word of lvl.words) {
        out.push({
          word,
          keys: keyPinyin(word.syl),
          initials: initialsOf(word.syl),
          level: lvl.level,
        })
      }
    }
    return out
  }, [pack])

  const byKeys = useMemo(() => {
    const map = new Map<string, Entry[]>()
    for (const e of allEntries) {
      const list = map.get(e.keys) ?? []
      list.push(e)
      map.set(e.keys, list)
    }
    return map
  }, [allEntries])

  const pool = useMemo(() => allEntries.filter((e) => e.level === level), [allEntries, level])
  const current = pool[index % Math.max(1, pool.length)]

  useEffect(() => {
    setIndex(0)
    setTyped('')
    setFeedback(null)
    inputRef.current?.focus()
  }, [level])

  const raw = typed.toLowerCase().replace(/[^a-z']/g, '').replace(/'/g, '')

  const candidates = useMemo<Entry[]>(() => {
    if (!raw) return []
    const exact = byKeys.get(raw) ?? []
    const out: Entry[] = []
    const seen = new Set<string>()
    const push = (e: Entry) => {
      if (!seen.has(e.word.hanzi) && out.length < 5) {
        seen.add(e.word.hanzi)
        out.push(e)
      }
    }
    for (const e of exact) push(e)
    if (out.length < 5) {
      for (const e of allEntries) {
        if (e.keys.startsWith(raw)) push(e)
        if (out.length >= 5) break
      }
    }
    if (out.length < 5 && raw.length >= 2) {
      for (const e of allEntries) {
        if (e.initials === raw) push(e)
        if (out.length >= 5) break
      }
    }
    return out
  }, [raw, byKeys, allEntries])

  const pickCandidate = (cand: Entry) => {
    if (!current) return
    if (cand.word.hanzi === current.word.hanzi) {
      setDoneCount((n) => n + 1)
      setFeedback({ ok: true, msg: `${cand.word.hanzi} · ${current.keys}` })
      setTyped('')
      setIndex((i) => (i + 1) % pool.length)
      inputRef.current?.focus()
    } else {
      setMistakes((m) => m + 1)
      setFeedback({
        ok: false,
        msg: settings.lang === 'vi'
          ? `Bạn chọn ${cand.word.hanzi}, từ cần gõ là ${current.word.hanzi} (${current.keys}).`
          : `Picked ${cand.word.hanzi}, target is ${current.word.hanzi} (${current.keys}).`,
      })
      setTyped('')
      inputRef.current?.focus()
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (candidates.length > 0) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        pickCandidate(candidates[0])
        return
      }
      if (/^[1-5]$/.test(e.key)) {
        const idx = Number(e.key) - 1
        if (candidates[idx]) {
          e.preventDefault()
          pickCandidate(candidates[idx])
          return
        }
      }
    }
    if (e.key === 'Escape') {
      setTyped('')
      setFeedback(null)
    }
  }

  if (!current) return <p className="note">{t('noChar')}</p>

  const needsV = current.word.syl.some((s) => /u:|ü/i.test(s))
  const totalAttempts = doneCount + mistakes
  const accuracy = totalAttempts > 0 ? Math.round((doneCount / totalAttempts) * 100) : 100
  const meanings = both(current.word.vi?.join('; '), current.word.en.slice(0, 3).join('; '), settings.lang)

  return (
    <section className="zh-typing">
      <p className="note">{t('zhTypeNote')}</p>

      <div className="units" role="group" aria-label="HSK">
        {pack.levels.map((l) => (
          <button type="button" key={l.level} className="tab" aria-pressed={l.level === level} onClick={() => setLevel(l.level)}>
            HSK {l.level}
          </button>
        ))}
      </div>

      <div className="ime-card">
        <div className="ime-stats">
          <span>{t('zhTypeStats', doneCount, accuracy)}</span>
          <label className="ime-toggle">
            <input type="checkbox" checked={showHint} onChange={(e) => setShowHint(e.target.checked)} />
            {t('zhTypeHint')}
          </label>
        </div>

        <div className="ime-prompt">
          <div className="ime-title-row">
            <span className="ime-hanzi" lang="zh-CN">{current.word.hanzi}</span>
            <Listen text={current.word.hanzi} audio={current.word.audio} />
          </div>
          {showHint && (
            <p className="ime-py">
              <span className="py">{wordPinyin(current.word.syl)}</span>
              <code>{current.keys}</code>
            </p>
          )}
          <div className="ime-meanings">
            {meanings.map(([lang, text], i) => (
              <p key={lang} lang={lang} className={i ? 'ime-m-sub' : 'ime-m-main'}>{text}</p>
            ))}
          </div>
          {needsV && <p className="ime-vtip">{t('zhTypeVTip')}</p>}
        </div>

        <div className="ime-box">
          <input
            ref={inputRef}
            type="text"
            className="ime-input"
            value={typed}
            onChange={(e) => { setTyped(e.target.value); setFeedback(null) }}
            onKeyDown={onKeyDown}
            placeholder={t('zhTypePlaceholder')}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label={t('zhTypePlaceholder')}
          />

          <div className="ime-bar" role="listbox" aria-label="Pinyin candidates">
            {candidates.length > 0 ? (
              candidates.map((cand, i) => (
                <button
                  key={cand.word.id}
                  type="button"
                  className={i === 0 ? 'ime-cand first' : 'ime-cand'}
                  onClick={() => pickCandidate(cand)}
                >
                  <small>{i + 1}.</small>
                  <span lang="zh-CN">{cand.word.hanzi}</span>
                </button>
              ))
            ) : (
              <span className="ime-empty">{raw ? t('zhTypeNoCand') : t('zhTypeBarHint')}</span>
            )}
          </div>
        </div>

        <div className="ime-footer">
          {feedback ? (
            <span className={feedback.ok ? 'ime-fb ok' : 'ime-fb err'} role="status">{feedback.msg}</span>
          ) : <span />}
          <button
            type="button"
            className="quiet"
            onClick={() => { setTyped(''); setFeedback(null); setIndex((i) => (i + 1) % pool.length); inputRef.current?.focus() }}
          >
            {t('skip')}
          </button>
        </div>
      </div>

      <p className="note">{t('zhWinTip')}</p>
    </section>
  )
}
