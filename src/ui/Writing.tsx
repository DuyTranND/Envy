import { useEffect, useMemo, useRef, useState } from 'react'
import fontUrl from '@fontsource/zhi-mang-xing/files/zhi-mang-xing-chinese-simplified-400-normal.woff2?url'
import { wordPinyin } from '../lib/pinyin'
import { bestOf, keepBest } from '../lib/records'
import { isDue } from '../lib/srs'
import { check, type Fault, type Path } from '../lib/strokes'
import type { StrokeData, Word } from '../lib/types'
import '../writing.css'
import { useApp } from './app-context'
import { ChineseTyping } from './ChineseTyping'
import { Gloss, Listen, Pinyin } from './Hanzi'
import { faultText, Model, Pad, Sheet, useReplay, Written, type Ink } from './Pad'
import { Write } from './Write'

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
const HAN = /\p{Script=Han}/u
const paths = (ink: Ink[]) => ink.map((s) => s.path)

type Entry = { char: string; word: Word; level: number; syl: string }

/** Every character of the course once, at the level where it first appears. */
function useChars(): Entry[] {
  const { pack, strokes, byHanzi } = useApp()
  return useMemo(() => {
    const seen = new Map<string, Entry>()
    for (const { level, words } of pack.levels) for (const w of words) {
      [...w.hanzi].forEach((char, i) => {
        if (seen.has(char) || !strokes[char]) return
        const alone = byHanzi.get(char)
        seen.set(char, { char, word: alone ?? w, level, syl: alone ? alone.syl[0] : w.syl[i] })
      })
    }
    return [...seen.values()]
  }, [pack, strokes, byHanzi])
}

const TAB_KEY = 'twotongues.writingTab'

export function Writing({ open, onOpen }: { open: string | null; onOpen: (char: string | null) => void }) {
  const { t, pack, cards } = useApp()
  const chars = useChars()
  const [tab, setTab] = useState<'hanzi' | 'pinyin'>(() => {
    try {
      return localStorage.getItem(TAB_KEY) === 'pinyin' ? 'pinyin' : 'hanzi'
    } catch { return 'hanzi' }
  })
  const [q, setQ] = useState('')
  const [level, setLevel] = useState(() => (pack.levels.find((l) => l.words.some((w) => !cards.has(w.id))) ?? pack.levels[0]).level)
  useEffect(() => { window.scrollTo(0, 0) }, [open])

  const entry = chars.find((c) => c.char === open)
  if (entry) return <Practice key={entry.char} entry={entry} onEnd={() => onOpen(null)} />

  const switchTab = (next: 'hanzi' | 'pinyin') => {
    setTab(next)
    try { localStorage.setItem(TAB_KEY, next) } catch { /* ignore */ }
  }

  const now = Date.now()
  const status = (char: string) => {
    const c = cards.get(`h:${char}`)
    return !c ? 'stNew' : isDue(c, now) ? 'stDue' : 'stKnown'
  }
  // Due characters first, then those from words already met, then the rest in course order.
  const rank = (e: Entry) => (status(e.char) === 'stDue' ? 0 : cards.has(`h:${e.char}`) || cards.has(e.word.id) ? 1 : 2)
  const key = plain(q.trim())
  const words = (e: Entry) => ` ${plain([...e.word.en, ...(e.word.vi ?? [])].join(' ')).split(/[^a-z0-9]+/).join(' ')}`
  const list = key
    ? chars.filter((e) => q.includes(e.char) || plain(wordPinyin([e.syl])).startsWith(key) || words(e).includes(` ${key}`))
    : chars.filter((e) => e.level === level).sort((a, b) => rank(a) - rank(b))

  return (
    <main className="writing">
      <h1>{tab === 'pinyin' ? t('zhTypeTitle') : t('writing')}</h1>
      <div className="units" role="group" aria-label={t('writing')}>
        <button type="button" className="tab" aria-pressed={tab === 'hanzi'} onClick={() => switchTab('hanzi')}>{t('hanziTab')}</button>
        <button type="button" className="tab" aria-pressed={tab === 'pinyin'} onClick={() => switchTab('pinyin')}>{t('zhTypeTab')}</button>
      </div>
      {tab === 'pinyin' ? (
        <ChineseTyping />
      ) : (
        <>
          <p className="note">{t('writingNote')}</p>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchChar')} aria-label={t('searchChar')} />
          {!key && (
            <div className="units" role="group" aria-label="HSK">
              {pack.levels.map((l) => (
                <button type="button" key={l.level} className="tab" aria-pressed={l.level === level} onClick={() => setLevel(l.level)}>HSK {l.level}</button>
              ))}
            </div>
          )}
          {!list.length && <p className="note">{t('noChar')}</p>}
          <ul className="chars">
            {list.map((e) => (
              <li key={e.char}>
                <button type="button" aria-label={t('writeChar', e.char)} onClick={() => onOpen(e.char)}>
                  <span className="hz" lang="zh-CN">{e.char}</span>
                  <span className="py">{wordPinyin([e.syl])}</span>
                  {status(e.char) !== 'stNew' && <span className={`st ${status(e.char)}`}>{t(status(e.char))}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}

const MODES = ['steps', 'whole', 'fast'] as const

function Practice({ entry: { char, word, syl }, onEnd }: { entry: Entry; onEnd: () => void }) {
  const { t, strokes } = useApp()
  const [mode, setMode] = useState<(typeof MODES)[number]>('steps')
  const data = strokes[char]
  return (
    <main className="writing">
      <div className="bar"><button type="button" className="quiet" onClick={onEnd}>{t('back')}</button></div>
      <header className="subject">
        <h1 lang="zh-CN">{char}</h1>
        <div><Pinyin syl={[syl]} /> {word.hanzi !== char && <span lang="zh-CN">{word.hanzi} </span>}<Gloss word={word} /></div>
        <Listen text={word.hanzi} audio={word.audio} />
      </header>
      <div className="stages" role="group" aria-label={t('modes')}>
        {MODES.map((m) => <button type="button" key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>{t(m)}</button>)}
      </div>
      {mode === 'steps' && <Write char={char} wordId={null} guided onDone={() => setMode('whole')} />}
      {mode === 'whole' && <Whole data={data} char={char} />}
      {mode === 'fast' && <Fast char={char} />}
    </main>
  )
}

function Faults({ faults, data }: { faults: Fault[]; data: StrokeData }) {
  const { t } = useApp()
  if (!faults.length) return <p className="verdict good" role="status">{t('allRight')}</p>
  return (
    <div className="verdict" role="status">
      <p>{t('faultsN', faults.length)}</p>
      <ul>{faults.map((f, i) => <li key={i}>{faultText(t, f, data)}</li>)}</ul>
    </div>
  )
}

/** Write it all, then have it checked. */
function Whole({ data, char }: { data: StrokeData; char: string }) {
  const { t } = useApp()
  const [ink, setInk] = useState<Ink[]>([])
  const [faults, setFaults] = useState<Fault[] | null>(null)
  const mine = useReplay(ink.length)
  const right = useReplay(data.strokes.length)
  if (faults) {
    return (
      <section className="stack">
        <Faults faults={faults} data={data} />
        <div className="pair">
          <figure><Sheet label={t('yours')}><Written ink={ink} faults={faults} shown={mine.shown} numbers /></Sheet><figcaption>{t('yours')}</figcaption></figure>
          <figure><Sheet label={t('standard')}><Model data={data} shown={right.shown} numbers /></Sheet><figcaption>{t('standard')}</figcaption></figure>
        </div>
        <footer className="actions wrap">
          <button type="button" className="ghost" onClick={() => mine.start()}>{t('replayMine')}</button>
          <button type="button" className="ghost" onClick={() => right.start()}>{t('replayRight')}</button>
          <button type="button" className="main" onClick={() => { setInk([]); setFaults(null) }}>{t('writeAgain')}</button>
        </footer>
      </section>
    )
  }
  return (
    <section className="stack">
      <p className="note">{t('wholeNote')}</p>
      <div className="pad"><Pad ink={ink} label={t('padOf', char)} onStroke={(s) => setInk((all) => [...all, s])} /></div>
      <footer className="actions wrap">
        <button type="button" className="ghost" disabled={!ink.length} onClick={() => setInk(ink.slice(0, -1))}>{t('undoStroke')}</button>
        <button type="button" className="ghost" disabled={!ink.length} onClick={() => setInk([])}>{t('clear')}</button>
        <button type="button" className="main" disabled={!ink.length} onClick={() => setFaults(check(paths(ink), data.medians as Path[]))}>{t('checkIt')}</button>
      </footer>
    </section>
  )
}

/** Words and real sentences to write quickly, besides the character itself. */
function Fast({ char }: { char: string }) {
  const { t, pack, strokes } = useApp()
  const texts = useMemo(() => {
    const ok = (s: string) => [...s].every((c) => strokes[c] || !HAN.test(c))
    const holders = pack.words.filter((w) => w.hanzi.includes(char))
    const words = holders.filter((w) => w.hanzi !== char && ok(w.hanzi)).map((w) => w.hanzi)
    const lines = holders.flatMap((w) => w.sentences.map((id) => pack.sentences[id].zh)).filter((s) => s.includes(char) && ok(s) && s.length <= 14)
    return [...new Set([char, ...words.slice(0, 4), ...lines.sort((a, b) => a.length - b.length).slice(0, 3)])]
  }, [pack, strokes, char])
  const [text, setText] = useState(char)
  return (
    <section className="stack">
      <p className="note">{t('fastNote')}</p>
      {texts.length > 1 && (
        <div className="units" role="group" aria-label={t('whatToWrite')}>
          {texts.map((s) => <button type="button" key={s} lang="zh-CN" className="tab" aria-pressed={s === text} onClick={() => setText(s)}>{s}</button>)}
        </div>
      )}
      <Rounds key={text} text={text} />
    </section>
  )
}

type Done = { ink: Ink[]; faults: Fault[] }
type Run = { chars: Done[]; ms: number; best: boolean }
const ROUNDS = 5
/** Fast strokes shake more, so their shape and place are judged less strictly. */
const LOOSE = 1.35

function Rounds({ text }: { text: string }) {
  const { t, strokes, settings } = useApp()
  const chars = useMemo(() => [...text].filter((c) => strokes[c]), [text, strokes])
  const [ink, setInk] = useState<Ink[]>([])
  const [done, setDone] = useState<Done[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [faint, setFaint] = useState(false)
  /** Set when a stroke of this round was written over the faint ones. */
  const helped = useRef(false)
  const [best, setBest] = useState(() => bestOf(text))
  const char = chars[done.length]
  const data = strokes[char]
  const demo = useReplay(data.strokes.length)
  const over = runs.length >= ROUNDS
  const sec = (ms: number) => (ms / 1000).toLocaleString(settings.lang === 'vi' ? 'vi-VN' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

  const restart = () => { setInk([]); setDone([]); helped.current = false }
  const finish = (all: Ink[]) => {
    const now = [...done, { ink: all, faults: check(paths(all), data.medians as Path[], LOOSE) }]
    setInk([])
    if (now.length < chars.length) return setDone(now)
    const ms = all.at(-1)!.to - now[0].ink[0].from
    const record = !helped.current && now.every((d) => !d.faults.length) && keepBest(text, ms)
    if (record) setBest(ms)
    setRuns([...runs, { chars: now, ms, best: record }])
    restart()
  }
  const stroke = (s: Ink) => {
    if (faint) helped.current = true
    const all = [...ink, s]
    if (all.length >= data.strokes.length) finish(all)
    else setInk(all)
  }

  return (
    <>
      <div className="sides">
        <section>
          <h2>{t('fast')}</h2>
          <div className="models">
            <Sheet label={t('standard')}><Model data={data} shown={demo.shown} numbers /></Sheet>
            <div>
              <div className="screen"><span lang="zh-CN">{char}</span><small>{t('screenFont')}</small></div>
              <button type="button" className="quiet" onClick={() => demo.start()}>{t('replayRight')}</button>
              <button type="button" className="quiet" onClick={() => demo.start(170)}>{t('replayFast')}</button>
            </div>
          </div>
          {over ? <Sheet /> : <Pad ink={ink} label={t('padOf', char)} onStroke={stroke}>{faint && <Model data={data} faint />}</Pad>}
          <p className="under">
            {t('turnN', Math.min(runs.length + 1, ROUNDS), ROUNDS)}
            {chars.length > 1 && !over && `, ${t('charOf', done.length + 1, chars.length)}`}
          </p>
          <div className="toggles">
            <label><input type="checkbox" checked={faint} onChange={(e) => setFaint(e.target.checked)} />{t('faint')}</label>
          </div>
          <footer className="actions wrap">
            {over ? <button type="button" className="main" onClick={() => { setRuns([]); restart() }}>{t('fiveMore')}</button> : <>
              <button type="button" className="ghost" disabled={!ink.length && !done.length} onClick={restart}>{t('restart')}</button>
              <button type="button" className="ghost" disabled={!ink.length} onClick={() => finish(ink)}>{t('done')}</button>
            </>}
          </footer>
          <p className="note">{t(faint ? 'faintNote' : 'fontNote')}</p>
        </section>
        <section>
          <h2>{t('cursive')}</h2>
          <Cursive key={char} char={char} />
        </section>
      </div>
      {chars.length > 1 && (
        <ol className="cells">
          {chars.map((c, i) => (
            <li key={i} className={i === done.length && !over ? 'now' : undefined}>
              <span lang="zh-CN">{c}</span>
              <Sheet>{done[i] && <Written ink={done[i].ink} faults={done[i].faults} />}</Sheet>
            </li>
          ))}
        </ol>
      )}
      <p><b>{best === null ? t('noRecord') : t('record', sec(best))}</b> <span className="note">{t('recordNote')}</span></p>
      {runs.length > 0 && (
        <ol className="runs" aria-live="polite">
          {runs.map((r, i) => {
            const bad = r.chars.flatMap((d, k) => d.faults.map((f) => `${chars.length > 1 ? `${chars[k]}: ` : ''}${faultText(t, f, strokes[chars[k]])}`))
            return (
              <li key={i}>
                <span className="time">{t('seconds', sec(r.ms))}</span>
                {chars.length === 1 && <Sheet><Written ink={r.chars[0].ink} faults={r.chars[0].faults} /></Sheet>}
                <div>
                  {chars.length > 1 && <p>{t('perMinute', Math.round((chars.length * 60_000) / r.ms))}</p>}
                  {bad.length ? <ul className="bad">{bad.map((b, k) => <li key={k}>{b}</li>)}</ul> : <p className="good">{t('noFault')}{r.best && <b>. {t('newRecord')}</b>}</p>}
                </div>
              </li>
            )
          }).reverse()}
        </ol>
      )}
    </>
  )
}

let font: Promise<unknown> | null = null
/** Two megabytes, so it is fetched only when fast writing is opened. */
function loadFont() {
  font ??= new FontFace('Zhi Mang Xing', `url(${fontUrl})`).load().then((f) => document.fonts.add(f))
  font.catch(() => { font = null })
  return font
}

/** Running script beside the fast standard form: a model to trace, compared by eye. */
function Cursive({ char }: { char: string }) {
  const { t } = useApp()
  const [ready, setReady] = useState<boolean | null>(null)
  const [ink, setInk] = useState<Ink[]>([])
  const [faint, setFaint] = useState(true)
  const [compare, setCompare] = useState(false)
  const [close, setClose] = useState<1 | 2 | 3 | null>(null)
  useEffect(() => {
    let live = true
    loadFont().then(() => live && setReady(true), () => live && setReady(false))
    return () => { live = false }
  }, [])
  if (ready === false) return <p className="alert" role="alert">{t('noFont')}</p>
  if (!ready) return null
  const glyph = (cls = '') => <text className={`running ${cls}`} x="512" y="800" textAnchor="middle">{char}</text>
  const clear = () => { setInk([]); setCompare(false); setClose(null) }
  return (
    <>
      <div className="models">
        <Sheet label={t('cursive')}>{glyph()}</Sheet>
        <p className="note">{t('cursiveNote')}</p>
      </div>
      <Pad ink={ink} label={t('cursivePad', char)} onStroke={(s) => { if (!compare) setInk((all) => [...all, s]) }}>{(faint || compare) && glyph(compare ? 'over' : 'faint')}</Pad>
      <p className="under">{t('selfCheck')}</p>
      <div className="toggles">
        <label><input type="checkbox" checked={faint} onChange={(e) => setFaint(e.target.checked)} />{t('faint')}</label>
      </div>
      {compare && (
        <div className="rate" role="status">
          <p>{close ? t(close === 3 ? 'closeHigh' : 'closeLow') : t('howClose')}</p>
          {!close && <div className="units">{([1, 2, 3] as const).map((n) => <button type="button" key={n} className="tab" onClick={() => setClose(n)}>{t(`close${n}`)}</button>)}</div>}
        </div>
      )}
      <footer className="actions wrap">
        <button type="button" className="ghost" disabled={!ink.length || compare} onClick={() => setInk(ink.slice(0, -1))}>{t('undoStroke')}</button>
        <button type="button" className="ghost" disabled={!ink.length} onClick={clear}>{t('clear')}</button>
        {compare ? <button type="button" className="main" onClick={clear}>{t('writeAgain')}</button>
          : <button type="button" className="main" disabled={!ink.length} onClick={() => setCompare(true)}>{t('compare')}</button>}
      </footer>
    </>
  )
}
