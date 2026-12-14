import { useEffect, useMemo, useRef, useState } from 'react'
import { wordPinyin } from '../lib/pinyin'
import { dayOf, isDue } from '../lib/srs'
import type { Word } from '../lib/types'
import { useApp } from './app-context'
import { Gloss, Headword, Listen, Meaning } from './Hanzi'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ'’\s]/g, '').toLowerCase()
/** " nha hang ": meanings can be searched without Vietnamese marks. */
const flat = (s: string) => ` ${s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ')}`

export function Words() {
  const { t, pack, cards } = useApp()
  const [q, setQ] = useState('')
  // Opens on the level being studied: the first one with words still to start.
  const [level, setLevel] = useState(() => (pack.levels.find((l) => l.words.some((w) => !cards.has(w.id))) ?? pack.levels[0]).level)
  const [open, setOpen] = useState<Word | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const index = useMemo(
    () => pack.words.map((w) => ({ w, py: fold(wordPinyin(w.syl)), meaning: flat([...w.en, ...(w.vi ?? [])].join(' ')) })),
    [pack],
  )
  const shown = useMemo(() => new Set(pack.levels.find((l) => l.level === level)!.words), [pack, level])
  const key = q.trim()
  const list = key
    ? index.filter(({ w, py, meaning }) => w.hanzi.includes(key) || (flat(key).trim() !== '' && (py.startsWith(fold(key)) || meaning.includes(flat(key).trimEnd()))))
    : index.filter(({ w }) => shown.has(w))

  useEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])

  const now = Date.now()
  const status = (w: Word) => {
    const c = cards.get(w.id)
    return !c ? 'stNew' : isDue(c, now) ? 'stDue' : 'stKnown'
  }
  const card = open && cards.get(open.id)

  return (
    <main className="words">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} />
      {!key && (
        <div className="units" role="group" aria-label="HSK">
          {pack.levels.map((l) => (
            <button type="button" key={l.level} className="tab" aria-pressed={l.level === level} onClick={() => setLevel(l.level)}>HSK {l.level}</button>
          ))}
        </div>
      )}
      {list.length === 0 && <p className="note">{t('none')}</p>}
      <ul className="wordlist">
        {list.map(({ w }) => (
          <li key={w.id}>
            <button type="button" onClick={() => setOpen(w)}>
              <span className="hz" lang="zh-CN">{w.hanzi}</span>
              <span className="py">{wordPinyin(w.syl)}</span>
              <Gloss word={w} className="en" />
              <span className={`st ${status(w)}`}>{t(status(w))}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} onClose={() => setOpen(null)} onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
        {open && (
          <section className="card">
            <Headword word={open} reading />
            <div className="center"><Listen text={open.hanzi} audio={open.audio} label /></div>
            <Meaning word={open} />
            {card && !isDue(card, now) && (
              <p className="note">{t('nextReview', dayOf(card.card.due.getTime()) - dayOf(now))}</p>
            )}
            <footer className="actions">
              <button type="button" className="ghost" onClick={() => dialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
      </dialog>
    </main>
  )
}
