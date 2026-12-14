import { useEffect, useMemo, useState } from 'react'
import { isDue } from '../lib/srs'
import type { Dialogue } from '../lib/types'
import { useApp } from './app-context'
import { both } from './Hanzi'
import { Talk } from './Talk'
import { Tapes } from './Tapes'

/** The dialogue to practise next: one that has come due, else the first new one. */
export function nextDialogue(dialogues: Dialogue[], cards: ReturnType<typeof useApp>['cards'], now: number) {
  const due = dialogues
    .filter((d) => cards.has(d.id) && isDue(cards.get(d.id)!, now))
    .sort((a, b) => cards.get(a.id)!.card.due.getTime() - cards.get(b.id)!.card.due.getTime())
  return due[0] ?? dialogues.find((d) => !cards.has(d.id)) ?? null
}

export function Speak({ open, onOpen }: { open: string | null; onOpen: (id: string | null) => void }) {
  const { t, dialogues, cards, settings } = useApp()
  const [all, setAll] = useState(false)
  const now = Date.now()
  const next = nextDialogue(dialogues, cards, now)
  const done = dialogues.filter((d) => cards.has(d.id)).length

  // Words of the dialogue that the learner has already started.
  const known = useMemo(() => new Map(dialogues.map((d) => {
    const words = new Set(d.lines.flatMap((l) => l.words.filter((w) => w[1]).map((w) => w[2] ?? w[0])))
    return [d.id, [[...words].filter((w) => cards.has(w)).length, words.size] as const]
  })), [dialogues, cards])

  useEffect(() => { window.scrollTo(0, 0) }, [open])
  const current = dialogues.find((d) => d.id === open)
  if (current) return <Talk key={current.id} dialogue={current} number={dialogues.indexOf(current) + 1} onEnd={() => onOpen(null)} />

  const status = (d: Dialogue) => (!cards.has(d.id) ? 'stNew' : isDue(cards.get(d.id)!, now) ? 'stDue' : 'stSpoken')
  const at = next ? dialogues.indexOf(next) : 0
  const shown = all ? dialogues : dialogues.slice(Math.max(0, at - 2), at + 8)

  return (
    <main className="speak">
      <section>
        <h1>{t('talks')}</h1>
        <p className="note">{t('talksNote')}</p>
        <p className="count">{t('talksDone', done, dialogues.length)}</p>
        <ol className="talks">
          {shown.map((d) => (
            <li key={d.id}>
              <button type="button" className={d === next ? 'next' : ''} onClick={() => onOpen(d.id)}>
                <span className="num">{dialogues.indexOf(d) + 1}</span>
                <span className="first">
                  <span lang="zh-CN">{d.lines[0].zh}</span>
                  {both(d.lines[0].vi, d.lines[0].en, settings.lang).map(([lang, text]) => <small key={lang} lang={lang}>{text}</small>)}
                </span>
                <span className="facts">
                  <span className={`st ${status(d)}`}>{t(status(d))}</span>
                  <small>{t('knownWords', ...known.get(d.id)!)}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {shown.length < dialogues.length && (
          <button type="button" className="ghost" onClick={() => setAll(true)}>{t('allTalks', dialogues.length)}</button>
        )}
      </section>
      <Tapes />
    </main>
  )
}
