import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { clips, play, record, stop, type Recording } from '../lib/audio'
import { wordPinyin } from '../lib/pinyin'
import { previewDays } from '../lib/srs'
import type { Dialogue, Grade, Line } from '../lib/types'
import { useApp } from './app-context'
import { both } from './Hanzi'

type Stage = 'listen' | 'repeat' | 'role'
const STAGES: Stage[] = ['listen', 'repeat', 'role']

function Text({ line, pinyin, known }: { line: Line; pinyin: boolean; known: (id?: string) => boolean }) {
  return (
    <span className="line" lang="zh-CN">
      {line.words.map(([text, py, id], i) => (
        <span key={i} className={py && !known(id) ? 'tok fresh' : 'tok'}>
          {pinyin && <small>{py ? wordPinyin(py.split(' ')) : ' '}</small>}
          {text}
        </span>
      ))}
    </span>
  )
}

export function Talk({ dialogue, number, onEnd }: { dialogue: Dialogue; number: number; onEnd: () => void }) {
  const { t, cards, record: save, settings } = useApp()
  const { lines } = dialogue
  const speakers = useMemo(() => [...new Set(lines.map((l) => l.who))], [lines])
  const [sounds, setSounds] = useState<string[] | null>(null)
  const [failed, setFailed] = useState<'sound' | 'mic' | 'save' | null>(null)
  const [stage, setStage] = useState<Stage>('listen')
  const [at, setAt] = useState<number | null>(null)
  const [slow, setSlow] = useState(false)
  const [pinyin, setPinyin] = useState(true)
  const [english, setEnglish] = useState(true)
  const [mine, setMine] = useState<Record<number, string>>({})
  const [live, setLive] = useState<'starting' | 'on' | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [peek, setPeek] = useState(false)
  const [finished, setFinished] = useState(false)
  const recording = useRef<Recording | null>(null)
  /** Raised whenever the learner does something else, so a running sequence ends. */
  const run = useRef(0)
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => {
    let alive = true
    let made: string[] = []
    clips(`/content/audio/dialogues/${dialogue.audio}.mp3`, lines.map((l) => l.at))
      .then((urls) => {
        made = urls
        if (alive) setSounds(urls)
        else urls.forEach((u) => URL.revokeObjectURL(u))
      })
      .catch(() => alive && setFailed('sound'))
    return () => { alive = false; made.forEach((u) => URL.revokeObjectURL(u)) }
  }, [dialogue, lines])

  const halt = useCallback(() => {
    run.current++
    recording.current?.cancel()
    recording.current = null
    setLive(null)
    stop()
  }, [])
  // Leaving the screen must silence the sound and let go of the microphone.
  const takes = useRef(mine)
  takes.current = mine
  useEffect(() => () => {
    run.current++
    recording.current?.cancel()
    stop()
    Object.values(takes.current).forEach((u) => URL.revokeObjectURL(u))
  }, [])

  useEffect(() => {
    if (at !== null) list.current?.children[at]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [at, role])

  /** Plays several sounds in a row. Returns false when interrupted. */
  const sequence = useCallback(async (items: { line: number; url: string; own?: boolean }[]) => {
    halt()
    const me = run.current
    try {
      for (const item of items) {
        setAt(item.line)
        await play(item.url, item.own || slow ? 1 : dialogue.rate)
        if (me !== run.current) return false
        await new Promise((r) => setTimeout(r, 250))
        if (me !== run.current) return false
      }
      return true
    } catch {
      if (me === run.current) setFailed('sound')
      return false
    }
  }, [halt, slow, dialogue])

  const model = (i: number) => ({ line: i, url: sounds![i] })
  const own = (i: number) => ({ line: i, url: mine[i], own: true })

  const startRecording = async () => {
    halt()
    const me = run.current
    setFailed(null)
    setLive('starting')
    try {
      const r = await record()
      if (me !== run.current) return r.cancel()
      recording.current = r
      setLive('on')
    } catch {
      if (me !== run.current) return
      setLive(null)
      setFailed('mic')
    }
  }
  const stopRecording = async () => {
    const r = recording.current
    if (!r || at === null) return
    const line = at
    const me = run.current
    recording.current = null
    const url = await r.stop()
    setLive(null)
    setMine((m) => {
      if (m[line]) URL.revokeObjectURL(m[line])
      return { ...m, [line]: url }
    })
    if (me !== run.current) return
    if (stage === 'repeat') void sequence([{ line, url, own: true }, model(line)])
    else void follow(line + 1)
  }

  /** Role play: the recording speaks the other parts and waits at the learner's lines. */
  const follow = async (from: number, as = role) => {
    setPeek(false)
    let next = from
    while (next < lines.length && lines[next].who !== as) next++
    const others = lines.slice(from, next).map((_, k) => model(from + k))
    if (others.length && !(await sequence(others))) return
    if (next < lines.length) setAt(next)
    else { setAt(null); setFinished(true) }
  }

  const enter = (s: Stage) => {
    halt()
    setStage(s)
    setFailed(null)
    setFinished(false)
    setPeek(false)
    setRole(null)
    setAt(s === 'repeat' ? 0 : null)
    if (s === 'repeat' && sounds) void sequence([model(0)])
  }
  const begin = (who: string) => {
    setRole(who)
    setFinished(false)
    Object.values(mine).forEach((u) => URL.revokeObjectURL(u))
    setMine({})
    void follow(0, who)
  }
  const go = (i: number) => { setAt(i); void sequence([model(i)]) }

  const grade = async (g: Grade) => {
    halt()
    try {
      await save({ id: crypto.randomUUID(), ts: Date.now(), card: dialogue.id, grade: g })
      onEnd()
    } catch {
      setFailed('save')
    }
  }
  const days = previewDays(cards.get(dialogue.id), Date.now())
  const when = (n: number) => (n <= 1 ? t('tomorrow') : n < 60 ? t('inDays', n) : t('inMonths', Math.round(n / 30)))

  const known = (id?: string) => id !== undefined && cards.has(id)
  const turn = stage === 'role' && role !== null && at !== null && lines[at].who === role
  const recorder = (
    <button type="button" className={live === 'on' ? 'mic on' : 'mic'} disabled={live === 'starting'} onClick={() => void (live === 'on' ? stopRecording() : startRecording())}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {live === 'on' ? <rect x="7" y="7" width="10" height="10" rx="1.5" /> : <path d="M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />}
      </svg>
      {t(live === 'on' ? 'stopRec' : 'rec')}
    </button>
  )

  return (
    <main className="talk">
      <div className="bar">
        <button type="button" className="quiet" onClick={onEnd}>{t('back')}</button>
        <h1>{t('talkN', number)}</h1>
      </div>
      {both(dialogue.sceneVi, dialogue.scene, settings.lang).slice(0, 1).map(([lang, text]) => <p key={lang} className="scene" lang={lang}>{text}</p>)}
      <div className="stages" role="group" aria-label={t('stages')}>
        {STAGES.map((s, i) => (
          <button type="button" key={s} aria-pressed={s === stage} onClick={() => enter(s)}><b>{i + 1}</b> {t(s)}</button>
        ))}
      </div>
      <p className="note">{t(stage === 'role' && role ? 'roleNote' : `${stage}Note` as const)}</p>
      {failed && <p className="alert" role="alert">{t(failed === 'mic' ? 'noMic' : failed === 'save' ? 'saveError' : 'noSound')}</p>}

      {stage === 'role' && !role ? (
        <div className="roles">
          {speakers.map((who) => (
            <button type="button" key={who} className="ghost" disabled={!sounds} onClick={() => begin(who)}>
              {t('playAs', who)} <small>{t('linesN', lines.filter((l) => l.who === who).length)}</small>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="toggles">
            <label><input type="checkbox" checked={pinyin} onChange={(e) => setPinyin(e.target.checked)} />{t('pinyin')}</label>
            <label><input type="checkbox" checked={english} onChange={(e) => setEnglish(e.target.checked)} />{t('english')}</label>
            <label><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} />{t('slow')}</label>
          </div>
          <ol className="lines" ref={list}>
            {lines.map((line, i) => {
              const hidden = stage === 'role' && line.who === role && !finished && !(peek && i === at) && !mine[i]
              // In role play the conversation unfolds one line at a time.
              const future = stage === 'role' && !finished && (at === null || i > at)
              return (
                <li key={i} className={`${i === at ? 'now' : ''}${line.who === role ? ' me' : ''}`} hidden={future}>
                  <button type="button" disabled={!sounds || live !== null || (stage === 'role' && !finished && hidden)} onClick={() => (stage === 'role' ? void sequence([model(i)]) : go(i))} aria-label={hidden ? undefined : `${t('listen')}: ${line.zh}`}>
                    <span className="who">{line.who}</span>
                    <span className="said">
                      {hidden ? <span className="cover">{t('yourLine')}</span> : <Text line={line} pinyin={pinyin} known={known} />}
                      {(english || hidden) && both(line.vi, line.en, settings.lang).map(([lang, text], n) => <span key={lang} className={n ? 'tr second' : 'tr'} lang={lang}>{text}</span>)}
                    </span>
                  </button>
                  {mine[i] && <button type="button" className="quiet" disabled={live !== null} onClick={() => void sequence([own(i)])}>{t('mine')}</button>}
                </li>
              )
            })}
          </ol>
        </>
      )}

      <footer className="actions">
        {stage === 'listen' && <>
          <button type="button" className="ghost" disabled={!sounds} onClick={() => void sequence(lines.map((_, i) => model(i))).then((ok) => ok && setAt(null))}>{t('playAll')}</button>
          <button type="button" className="main" disabled={!sounds} onClick={() => enter('repeat')}>{t('toRepeat')}</button>
        </>}
        {stage === 'repeat' && at !== null && <>
          <button type="button" className="ghost" disabled={!sounds || live !== null} onClick={() => go(at)}>{t('listen')}</button>
          {recorder}
          {at + 1 < lines.length
            ? <button type="button" className={mine[at] ? 'main' : 'ghost'} disabled={!sounds || live !== null} onClick={() => go(at + 1)}>{t('nextLine')}</button>
            : <button type="button" className={mine[at] ? 'main' : 'ghost'} disabled={!sounds || live !== null} onClick={() => enter('role')}>{t('toRole')}</button>}
        </>}
        {turn && !finished && <>
          <button type="button" className="ghost" disabled={live !== null || peek} onClick={() => setPeek(true)}>{t('peek')}</button>
          {recorder}
          <button type="button" className="ghost" disabled={live !== null} onClick={() => void follow(at! + 1)}>{t('skip')}</button>
        </>}
        {finished && (
          <div className="rate">
            <button type="button" className="ghost" onClick={() => void sequence(lines.map((_, i) => (mine[i] ? own(i) : model(i)))).then((ok) => ok && setAt(null))}>{t('replayAll')}</button>
            <p>{t('rateTalk')}</p>
            <div className="grades">
              {([1, 2, 3, 4] as Grade[]).map((g) => (
                <button type="button" key={g} className={`g${g}`} onClick={() => void grade(g)}>{t(`g${g}`)}<small>{when(days[g])}</small></button>
              ))}
            </div>
          </div>
        )}
      </footer>
    </main>
  )
}
