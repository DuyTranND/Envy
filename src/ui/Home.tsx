import { useMemo } from 'react'
import { buildPlan, type Step } from '../lib/session'
import { dayOf, isDue } from '../lib/srs'
import { stats } from '../lib/stats'
import { useApp } from './app-context'
import { nextDialogue } from './Speak'

export function Days() {
  const { t, reviews } = useApp()
  const s = stats(reviews, Date.now())
  return (
    <figure className="days">
      <figcaption>{t('last14')}</figcaption>
      <div role="img" aria-label={t('studied', s.studied)}>
        {s.days.map((n, i) => <i key={i} className={n ? 'on' : ''} />)}
      </div>
      <p>{t('studied', s.studied)}</p>
    </figure>
  )
}

export function Home({ onStart, onSpeak }: { onStart: (steps: Step[]) => void; onSpeak: (id: string) => void }) {
  const { t, pack, dialogues, cards, reviews, settings, voice, setSettings } = useApp()
  const now = Date.now()
  const day = dayOf(now)
  // `day` is listed so the plan is rebuilt when the app stays open overnight.
  const plan = useMemo(() => buildPlan(pack, cards, Date.now(), settings), [pack, cards, settings, day])
  const started = (words: typeof pack.words) => words.filter((w) => cards.has(w.id)).length
  const left = started(pack.words) < pack.words.length
  // The level being studied is the first one with words still to start.
  const { level, words } = pack.levels.find((l) => started(l.words) < l.words.length) ?? pack.levels.at(-1)!
  const met = started(words)
  const talk = nextDialogue(dialogues, cards, now)
  const startedToday = reviews.some((r) => dayOf(r.ts) === day)
  const todo = plan.due + plan.fresh + plan.write
  const minutes = Math.max(1, Math.round((plan.due * 9 + plan.fresh * 50 + plan.write * 60) / 60))
  const tomorrow = pack.words.filter((w) => cards.has(w.id) && isDue(cards.get(w.id)!, now + 86_400_000)).length

  const more = () => {
    const used = pack.words.filter((w) => cards.has(w.id) && dayOf(cards.get(w.id)!.first) === day).length
    onStart(buildPlan(pack, cards, now, { newWords: used + 4, newChars: 0 }).steps)
  }

  return (
    <main className="home">
      <section className="today">
        {todo ? (
          <>
            <ul className="counts">
              {([['due', plan.due], ['fresh', plan.fresh], ['write', plan.write]] as const).map(([k, n]) => (
                <li key={k} className={n ? '' : 'zero'}><b>{n}</b> {t(k)}</li>
              ))}
            </ul>
            <button type="button" className="main big" onClick={() => onStart(plan.steps)}>
              {t(startedToday ? 'resume' : 'start')}
              <small>{t('minutes', minutes)}</small>
            </button>
          </>
        ) : (
          <>
            <h1>{t('doneTitle')}</h1>
            <p>{t('doneBody', tomorrow)}</p>
            {left && <button type="button" className="ghost" onClick={more}>{t('more')}</button>}
          </>
        )}
      </section>
      {talk && (
        <section className="say">
          <div>
            <h2>{t('speakToday')}</h2>
            <p><span lang="zh-CN">{talk.lines[0].zh}</span> <span className="note" lang={settings.lang}>{talk.lines[0][settings.lang]}</span></p>
          </div>
          <button type="button" className="ghost" onClick={() => onSpeak(talk.id)}>{t('openTalk', dialogues.indexOf(talk) + 1)}</button>
        </section>
      )}
      <section className="level">
        <p>{t('met', met, words.length, level)}</p>
        <progress max={words.length} value={met} aria-label={t('met', met, words.length, level)} />
        <Days />
      </section>
      {voice !== null && <p className="note">{t(voice ? 'voiceNote' : 'noVoice')}</p>}
      <button type="button" className="quiet language" onClick={() => setSettings({ ...settings, lang: settings.lang === 'vi' ? 'en' : 'vi' })}>
        {settings.lang === 'vi' ? 'English' : 'Tiếng Việt'}
      </button>
    </main>
  )
}
