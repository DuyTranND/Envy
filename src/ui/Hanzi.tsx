import { posLabel } from '../i18n'
import { nuancesFor, type NuanceItem } from '../lib/nuances'
import { accent, toneOf, wordPinyin } from '../lib/pinyin'
import { sketchFor } from '../lib/sketches'
import { speak } from '../lib/speech'
import type { Sentence, Word } from '../lib/types'
import { useApp } from './app-context'

/** How the voice moves in each tone: level, rising, dipping, falling, light. */
const CONTOUR = ['', 'M3 4H25', 'M3 13L25 3', 'M3 6C8 17 14 17 17 11L25 3', 'M3 3L25 14']

export function Pinyin({ syl, spaced }: { syl: string[]; spaced?: boolean }) {
  return (
    <span className={spaced ? 'pinyin spaced' : 'pinyin'}>
      {syl.map((s, i) => (
        <span key={i} className="syl">
          <svg viewBox="0 0 28 17" aria-hidden="true">
            {toneOf(s) < 5 ? <path d={CONTOUR[toneOf(s)]} /> : <circle cx="14" cy="10" r="2.6" />}
          </svg>
          {accent(s)}
        </span>
      ))}
    </span>
  )
}

/** The practice-book square every character is learned in. */
export function Square({ char, children }: { char?: string; children?: React.ReactNode }) {
  const { strokes } = useApp()
  const data = char ? strokes[char] : undefined
  return (
    <span className="square">
      <svg viewBox="0 0 1024 1024" aria-hidden="true">
        <path className="guide" d="M512 0V1024M0 512H1024" />
        {data && (
          <g transform="translate(102 819) scale(.8 -.8)">
            {data.strokes.map((d, i) => <path key={i} d={d} />)}
          </g>
        )}
      </svg>
      {children}
    </span>
  )
}

export function Headword({ word, reading }: { word: Word; reading: boolean }) {
  const chars = [...word.hanzi]
  return (
    <div className={`headword n${Math.min(chars.length, 4)}`} lang="zh-CN" role="img" aria-label={word.hanzi}>
      {chars.map((c, i) => (
        <div key={i} className="cell">
          <div className="reading" aria-hidden={!reading}>{reading && <Pinyin syl={[word.syl[i]]} />}</div>
          <Square char={c} />
        </div>
      ))}
    </div>
  )
}

/** `audio` names a person's recording; without one the browser's voice reads it. */
export function Listen({ text, audio, label }: { text: string; audio?: string; label?: boolean }) {
  const { t, voice } = useApp()
  if (!voice && !audio) return null
  return (
    <span className="listen">
      <button type="button" className="quiet" aria-label={t('listen')} title={t('listen')} onClick={() => void speak(text, audio)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" /></svg>
        {label && t('listen')}
      </button>
      {label && <button type="button" className="quiet" onClick={() => void speak(text, audio, true)}>{t('slow')}</button>}
    </span>
  )
}

type Lang = 'vi' | 'en'
/** Vietnamese and English, the app's language first; only what there is. */
export const both = <V,>(vi: V | undefined, en: V | undefined, lang: Lang) => {
  const all = [['vi', vi], ['en', en]] as [Lang, V | undefined][]
  return (lang === 'vi' ? all : all.reverse()).filter((x): x is [Lang, V] => !!x[1])
}
const glosses = (w: Word, lang: Lang) => both(w.vi, w.en.length ? w.en : undefined, lang)

/** A short line per language, for lists. The decks do not put the main sense first, so all of theirs are shown. */
export function Gloss({ word, className }: { word: Word; className?: string }) {
  const { settings } = useApp()
  return (
    <span className={className}>
      {glosses(word, settings.lang).map(([lang, g], i) => <span key={lang} lang={lang} className={i ? 'second' : undefined}>{lang === 'vi' ? g.join('; ') : g[0]}</span>)}
    </span>
  )
}

export function Example({ s, focus }: { s: Sentence; focus: string }) {
  const { byHanzi, byId, settings } = useApp()
  return (
    <li className="example">
      <div className="line" lang="zh-CN">
        {s.tokens.map((tok, i) => {
          const w = s.read?.[i] !== undefined ? byId.get(s.read[i]) : byHanzi.get(tok)
          return (
            <span key={i} className={tok === focus ? 'tok focus' : 'tok'}>
              <small>{w ? wordPinyin(w.syl) : ' '}</small>
              {tok}
            </span>
          )
        })}
        <Listen text={s.zh} />
      </div>
      {both(s.vi, s.en, settings.lang).map(([lang, line]) => <p key={lang} lang={lang}>{line}</p>)}
    </li>
  )
}

export function Sketch({ word }: { word: Word }) {
  const def = sketchFor(word.hanzi)
  if (!def) return null
  return (
    <figure className="sketch" aria-hidden="true">
      <svg viewBox="0 0 80 64" dangerouslySetInnerHTML={{ __html: def.svg }} />
    </figure>
  )
}

function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return <>{parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p))}</>
}

export function NuanceCard({ item }: { item: NuanceItem }) {
  const { t, settings } = useApp()
  const lang = settings.lang
  const tagKey = item.kind === 'zh' ? 'zhConfusable' : item.kind === 'en-phrasal' ? 'enPhrasal' : 'enConfusable'
  const trap = lang === 'vi' ? item.looksLikeVi : item.looksLikeEn
  return (
    <div className={`nuance-item ${item.kind}`}>
      <div className="nuance-head">
        <span className="nuance-tag">{t(tagKey)}</span>
        <strong className="nuance-term">{item.title}</strong>
      </div>
      {trap && <p className="nuance-trap">{trap}</p>}
      <p className="nuance-body"><RichText text={lang === 'vi' ? item.vi : item.en} /></p>
      <p className="nuance-ex">{item.example}</p>
    </div>
  )
}

export function Meaning({ word }: { word: Word }) {
  const { t, pack, settings } = useApp()
  const nuances = nuancesFor(word)
  return (
    <div className="meaning">
      <Sketch word={word} />
      {glosses(word, settings.lang).map(([lang, g], i) => <p key={lang} className={i ? 'gloss second' : 'gloss'} lang={lang}>{g.join('; ')}</p>)}
      <Pos word={word} lang={settings.lang} />
      {word.sentences.length ? (
        <ul className="examples">{word.sentences.map((id) => <Example key={id} s={pack.sentences[id]} focus={word.hanzi} />)}</ul>
      ) : <p className="note">{t('noSentence')}</p>}
      {nuances.length > 0 && (
        <aside className="nuance-box" aria-label={t('nuanceTitle')}>
          <p className="nuance-box-title">{t('nuanceTitle')}</p>
          {nuances.map((item) => <NuanceCard key={item.id} item={item} />)}
        </aside>
      )}
    </div>
  )
}

function Pos({ word, lang }: { word: Word; lang: 'vi' | 'en' }) {
  return word.pos.length ? <p className="pos">{word.pos.map((p) => posLabel(p, lang)).join(', ')}</p> : null
}
