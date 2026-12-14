import HanziWriter from 'hanzi-writer'
import { useEffect, useRef, useState } from 'react'
import { useApp } from './app-context'
import { Gloss, Listen, Pinyin, Square } from './Hanzi'

type Stage = 'watch' | 'trace' | 'blank' | 'done'

export function Write({ char, wordId, guided, onDone }: {
  char: string; wordId: string | null; guided: boolean; onDone: (mistakes: number) => void
}) {
  const { t, strokes, byId } = useApp()
  const box = useRef<HTMLDivElement>(null)
  const writer = useRef<HanziWriter | null>(null)
  const [stage, setStage] = useState<Stage>(guided ? 'watch' : 'blank')
  const [mistakes, setMistakes] = useState(0)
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
    if (stage === 'watch') {
      void w.showOutline()
      void w.animateCharacter()
    } else if (stage === 'trace' || stage === 'blank') {
      void w.hideCharacter({ duration: 0 })
      void (stage === 'trace' ? w.showOutline({ duration: 0 }) : w.hideOutline({ duration: 0 }))
      void w.quiz({
        showHintAfterMisses: stage === 'trace' ? 1 : 3,
        onComplete: ({ totalMistakes }) => {
          if (!live) return
          if (stage === 'trace') setTimeout(() => live && setStage('blank'), 700)
          else { setMistakes(totalMistakes); setStage('done') }
        },
      })
    }
    return () => { live = false; if (stage === 'trace' || stage === 'blank') w.cancelQuiz() }
  }, [stage])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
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
