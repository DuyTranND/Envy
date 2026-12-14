import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChatScenario } from '../lib/chat-scenarios'
import { REAL_DIALOGUES, SPOKEN_SWAPS, type RealDialogue } from '../lib/real-talk'
import { isDue } from '../lib/srs'
import type { Dialogue } from '../lib/types'
import { useApp } from './app-context'
import { Chat } from './Chat'
import { both, Listen } from './Hanzi'
import { RealTalks } from './RealTalks'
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
  const [chatScenario, setChatScenario] = useState<ChatScenario | null>(null)
  const [realOpen, setRealOpen] = useState<RealDialogue | null>(null)
  const [showSwaps, setShowSwaps] = useState(false)
  const realDialog = useRef<HTMLDialogElement>(null)
  const swapsDialog = useRef<HTMLDialogElement>(null)
  const now = Date.now()
  const next = nextDialogue(dialogues, cards, now)
  const done = dialogues.filter((d) => cards.has(d.id)).length

  // Words of the dialogue that the learner has already started.
  const known = useMemo(() => new Map(dialogues.map((d) => {
    const words = new Set(d.lines.flatMap((l) => l.words.filter((w) => w[1]).map((w) => w[2] ?? w[0])))
    return [d.id, [[...words].filter((w) => cards.has(w)).length, words.size] as const]
  })), [dialogues, cards])

  useEffect(() => { window.scrollTo(0, 0) }, [open, chatScenario])
  useEffect(() => { if (realOpen) realDialog.current?.showModal() }, [realOpen])
  useEffect(() => { if (showSwaps) swapsDialog.current?.showModal() }, [showSwaps])
  const current = dialogues.find((d) => d.id === open)
  if (current) return <Talk key={current.id} dialogue={current} number={dialogues.indexOf(current) + 1} onEnd={() => onOpen(null)} />
  if (chatScenario) return <Chat scenario={chatScenario} onPick={setChatScenario} onBack={() => setChatScenario(null)} />

  const status = (d: Dialogue) => (!cards.has(d.id) ? 'stNew' : isDue(cards.get(d.id)!, now) ? 'stDue' : 'stSpoken')
  const at = next ? dialogues.indexOf(next) : 0
  const shown = all ? dialogues : dialogues.slice(Math.max(0, at - 2), at + 8)

  return (
    <main className="speak">
      <Chat scenario={null} onPick={setChatScenario} onBack={() => setChatScenario(null)} />
      <section className="real-talk">
        <div className="real-head">
          <h1>{t('realTalkTitle')}</h1>
          <button type="button" className="ghost" onClick={() => setShowSwaps(true)}>{t('swapsBtn')}</button>
        </div>
        <p className="note">{t('realTalkNote')}</p>
        <div className="real-grid">
          {REAL_DIALOGUES.map((rd) => (
            <button key={rd.id} type="button" className="real-card" onClick={() => setRealOpen(rd)}>
              <strong>{settings.lang === 'vi' ? rd.titleVi : rd.titleEn}</strong>
              <span className="real-first" lang="zh-CN">{rd.lines[0].zh}</span>
              <small>{settings.lang === 'vi' ? rd.sceneVi : rd.sceneEn}</small>
            </button>
          ))}
        </div>
      </section>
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
      <RealTalks />
      <Tapes />
      <dialog ref={realDialog} className="nuances-dialog" onClose={() => setRealOpen(null)} onClick={(e) => e.target === e.currentTarget && realDialog.current?.close()}>
        {realOpen && (
          <section className="card">
            <h2>{settings.lang === 'vi' ? realOpen.titleVi : realOpen.titleEn}</h2>
            <p className="note">{settings.lang === 'vi' ? realOpen.sceneVi : realOpen.sceneEn}</p>
            <ul className="real-lines">
              {realOpen.lines.map((l, i) => (
                <li key={i} className="real-line">
                  <div className="real-line-top">
                    <span className="who">{l.who}</span>
                    <Listen text={l.zh} label />
                  </div>
                  <p className="real-zh" lang="zh-CN">{l.zh}</p>
                  <p className="py">{l.py}</p>
                  {both(l.vi, l.en, settings.lang).map(([lang, txt]) => <p key={lang} className="real-tr" lang={lang}>{txt}</p>)}
                </li>
              ))}
            </ul>
            <footer className="actions">
              <button type="button" className="ghost" onClick={() => realDialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
      </dialog>
      <dialog ref={swapsDialog} className="nuances-dialog" onClose={() => setShowSwaps(false)} onClick={(e) => e.target === e.currentTarget && swapsDialog.current?.close()}>
        {showSwaps && (
          <section className="card">
            <h2>{t('swapsTitle')}</h2>
            <div className="nuances-list">
              {SPOKEN_SWAPS.map((s) => (
                <div key={s.id} className="nuance-item">
                  <div className="swap-row">
                    <span className="swap-old"><small>{t('textbookLabel')}:</small> <del lang="zh-CN">{s.textbook}</del></span>
                    <span className="swap-new"><small>{t('realLifeLabel')}:</small> <strong lang="zh-CN">{s.real}</strong></span>
                    <Listen text={s.real.split('/')[0].trim()} />
                  </div>
                  <p className="py">{s.realPy}</p>
                  <p className="nuance-body">{settings.lang === 'vi' ? s.vi : s.en}</p>
                  <p className="nuance-ex">{settings.lang === 'vi' ? s.noteVi : s.noteEn}</p>
                </div>
              ))}
            </div>
            <footer className="actions">
              <button type="button" className="ghost" onClick={() => swapsDialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
      </dialog>
    </main>
  )
}
