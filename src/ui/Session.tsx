import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { advance, gradeWriting, type Step } from '../lib/session'
import { speak, hush } from '../lib/speech'
import { previewDays } from '../lib/srs'
import type { Grade } from '../lib/types'
import { useApp } from './app-context'
import { Headword, Listen, Meaning } from './Hanzi'
import { Write } from './Write'

type Past = { queue: Step[]; review: string | null }

export function Session({ steps, onEnd }: { steps: Step[]; onEnd: () => void }) {
  const { t, byId, pack, cards, settings, record, unrecord } = useApp()
  const [queue, setQueue] = useState(steps)
  const [past, setPast] = useState<Past[]>([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState(false)
  const busy = useRef(false)
  const step = queue[0]
  const word = step && step.kind !== 'write' ? byId.get(step.id) : undefined
  const revealed = step?.kind === 'intro' || open

  const go = useCallback(async (grade?: Grade) => {
    if (busy.current || !step) return
    busy.current = true
    try {
      let review: string | null = null
      if (grade && step.kind !== 'intro' && step.scored) {
        review = crypto.randomUUID()
        await record({ id: review, ts: Date.now(), card: step.id, grade })
      }
      setPast((p) => [...p, { queue, review }])
      setOpen(false)
      setError(false)
      setQueue(advance(queue, grade))
    } catch {
      setError(true)
    } finally {
      busy.current = false
    }
  }, [queue, step, record])

  const undo = async () => {
    const last = past.at(-1)
    if (!last || busy.current) return
    busy.current = true
    try {
      if (last.review) await unrecord(last.review)
      setQueue(last.queue)
      setPast(past.slice(0, -1))
      setOpen(false)
    } finally {
      busy.current = false
    }
  }

  useEffect(() => { if (!queue.length) onEnd() }, [queue, onEnd])
  useEffect(() => () => void hush(), [])
  useEffect(() => {
    if (word && revealed && settings.autoplay) void speak(word.hanzi, word.audio)
  }, [step, word, revealed, settings.autoplay])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!step || step.kind === 'write' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        if (step.kind === 'intro') void go()
        else if (!open) setOpen(true)
        else void go(3)
      } else if (step.kind === 'recall' && open && /^[1-4]$/.test(e.key)) void go(Number(e.key) as Grade)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [step, open, go])

  const days = useMemo(
    () => (step?.kind === 'recall' && step.scored ? previewDays(cards.get(step.id), Date.now()) : null),
    [step, cards],
  )
  const when = (n: number) => (n <= 1 ? t('tomorrow') : n < 60 ? t('inDays', n) : t('inMonths', Math.round(n / 30)))

  if (!step) return null
  const total = past.length + queue.length
  const item = step.kind === 'write' ? pack.writing.find((h) => h.id === step.id)! : null

  return (
    <main className="session">
      <div className="bar">
        <button type="button" className="quiet" onClick={onEnd}>{t('quit')}</button>
        <progress max={total} value={past.length} aria-label={`${past.length}/${total}`} />
        <button type="button" className="quiet" disabled={!past.length} onClick={() => void undo()}>{t('undo')}</button>
      </div>
      {error && <p className="alert" role="alert">{t('saveError')}</p>}

      {item && step.kind === 'write' && (
        <Write key={`${past.length}`} char={item.char} wordId={item.word} guided={step.guided} onDone={(m) => void go(gradeWriting(m))} />
      )}

      {word && (
        <section className="card" key={past.length}>
          <p className="prompt">
            {step.kind === 'intro' ? t('newWord') : step.kind === 'recall' && !step.scored ? t('again') : t('recallQ')}
          </p>
          <Headword word={word} reading={revealed} />
          {revealed && <>
            <div className="center"><Listen text={word.hanzi} audio={word.audio} label /></div>
            <Meaning word={word} />
          </>}
          <footer className="actions">
            {step.kind === 'intro' && <button type="button" className="main" onClick={() => void go()}>{t('next')}</button>}
            {step.kind === 'recall' && !open && <button type="button" className="main" onClick={() => setOpen(true)}>{t('show')}</button>}
            {step.kind === 'recall' && open && (
              <div className={days ? 'grades' : 'grades two'}>
                {(days ? ([1, 2, 3, 4] as Grade[]) : ([1, 3] as Grade[])).map((g) => (
                  <button type="button" key={g} className={`g${g}`} onClick={() => void go(g)}>
                    {t(`g${g}`)}
                    {days && <small>{when(days[g])}</small>}
                  </button>
                ))}
              </div>
            )}
          </footer>
        </section>
      )}
    </main>
  )
}
