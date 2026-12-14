import HanziWriter from 'hanzi-writer'
import { useEffect, useRef, useState } from 'react'
import { explain, type Path } from '../lib/strokes'
import { useApp } from './app-context'
import { Gloss, Listen, Pinyin, Square } from './Hanzi'
import { faultText } from './Pad'

type Stage = 'watch' | 'trace' | 'blank' | 'done'

export function Write({ char, wordId, guided, onDone }: {
  char: string; wordId: string | null; guided: boolean; onDone: (mistakes: number) => void
}) {
  const { t, strokes, byId } = useApp()
  const box = useRef<HTMLDivElement>(null)
  const writer = useRef<HanziWriter | null>(null)
  const [stage, setStage] = useState<Stage>(guided ? 'watch' : 'blank')
  const [mistakes, setMistakes] = useState(0)
  /** What was wrong with the stroke just refused. */
  const [why, setWhy] = useState('')
  const word = wordId ? byId.get(wordId) : undefined

  useEffect(() => {
    const el = box.current!
    el.replaceChildren()
    const size = el.clientWidth
    const css = getComputedStyle(document.documentElement)
    const ink = css.getPropertyValue('--ink').trim()
    writer.current = HanziWriter.create(el, char, {
      width: size, height: size, padding: size * 0.1,
      charDataLoader: () => strokes[char],
      showCharacter: false, showOutline: false,
      strokeColor: ink, drawingColor: ink, outlineColor: '#cfdcd3', highlightColor: '#d1382b',
      drawingWidth: 26, strokeAnimationSpeed: 1.1, delayBetweenStrokes: 260,
    })
    return () => { writer.current?.cancelQuiz(); writer.current = null; el.replaceChildren() }
  }, [char, strokes])

  useEffect(() => {
    const w = writer.current
    if (!w) return
    let live = true
    setWhy('')
    if (stage === 'watch') {
      void w.showOutline()
      void w.animateCharacter()
    } else if (stage === 'trace' || stage === 'blank') {
      void w.hideCharacter({ duration: 0 })
      void (stage === 'trace' ? w.showOutline({ duration: 0 }) : w.hideOutline({ duration: 0 }))
      void w.quiz({
        showHintAfterMisses: stage === 'trace' ? 1 : 3,
        onCorrectStroke: () => live && setWhy(''),
        onMistake: ({ strokeNum, drawnPath }) => {
          if (!live) return
          const f = explain(drawnPath.points.map((p) => [p.x, p.y]), strokes[char].medians as Path[], strokeNum)
          setWhy(f.kind === 'order' ? t('fOrderNow', f.n, f.at) : faultText(t, f, strokes[char]))
          if (f.kind === 'order') void w.highlightStroke(strokeNum)
        },
        onComplete: ({ totalMistakes }) => {
          if (!live) return
          if (stage === 'trace') setTimeout(() => live && setStage('blank'), 700)
          else { setMistakes(totalMistakes); setStage('done') }
        },
      })
    }
    return () => { live = false; if (stage === 'trace' || stage === 'blank') w.cancelQuiz() }
  }, [stage, char, strokes, t])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
      // A focused button or field keeps its own keys.
      if (e.target instanceof Element && e.target.closest('button, input')) return
      if (stage === 'watch') { e.preventDefault(); setStage('trace') }
      if (stage === 'done') { e.preventDefault(); onDone(mistakes) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [stage, mistakes, onDone])

  return (
    <section className="write">
      <header>
        <p className="prompt">{stage === 'done' ? (mistakes ? t('mistakes', mistakes) : t('perfect')) : t(stage)}</p>
        {word && (
          <p className="cue">
            {t('writeFor')} <Pinyin syl={word.syl} /> <Gloss word={word} /> <Listen text={word.hanzi} audio={word.audio} />
          </p>
        )}
        {word && [...word.hanzi].length > 1 && (
          <p className="blanked" lang="zh-CN">{[...word.hanzi].map((c, i) => (c === char && stage !== 'done' ? <i key={i} /> : <b key={i}>{c}</b>))}</p>
        )}
      </header>
      <div className="pad"><Square><div ref={box} className="ink" /></Square></div>
      {(stage === 'trace' || stage === 'blank') && <p className="why" role="status">{why}</p>}
      <footer className="actions">
        {stage === 'watch' && <>
          <button type="button" className="ghost" onClick={() => void writer.current?.animateCharacter()}>{t('replay')}</button>
          <button type="button" className="main" onClick={() => setStage('trace')}>{t('startWrite')}</button>
        </>}
        {stage === 'trace' && <button type="button" className="ghost" onClick={() => setStage('watch')}>{t('replay')}</button>}
        {stage === 'blank' && <p className="note">{t('blankHint')}</p>}
        {stage === 'done' && <button type="button" className="main" onClick={() => onDone(mistakes)}>{t('next')}</button>}
      </footer>
    </section>
  )
}
