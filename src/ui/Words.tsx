import { useEffect, useMemo, useRef, useState } from 'react'
import { NUANCES } from '../lib/nuances'
import { wordPinyin } from '../lib/pinyin'
import { speak, speakEnglish, useEnglishVoice } from '../lib/speech'
import { play } from '../lib/audio'
import { dayOf, isDue } from '../lib/srs'
import type { Word } from '../lib/types'
import { useApp } from './app-context'
import { Gloss, Headword, Listen, Meaning, NuanceCard } from './Hanzi'
import { Sketch } from './Sketch'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ'’\s]/g, '').toLowerCase()
/** " nha hang ": meanings can be searched without Vietnamese marks. */
const flat = (s: string) => ` ${s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ')}`

type ZhExtra = {
  id: string
  zh: string
  pinyin: string
  en: string[]
  kind: 'word' | 'phrase'
  example: { zh: string; en: string; by: string }
}

type EnExtra = {
  id: string
  word: string
  pos: string
  level: string
  kind: 'word' | 'phrase'
  example: { en: string; by: string }
}

type VocabPack = {
  zhWords: ZhExtra[]
  zhPhrases: ZhExtra[]
  enWords: EnExtra[]
  enPhrases: EnExtra[]
}

type RadicalItem = {
  id: string
  num: number
  strokes: number
  radical: string
  chars: string[]
  pinyin: string
  short: string
  rhyme: string
  detail: string
  images: string[]
  gif: string | null
  audio: string | null
}

type EnAnkiItem = {
  id: string
  deck: '4000' | 'ielts' | 'collocations' | 'chunks'
  word: string
  ipa: string
  en: string
  vi: string
  ex: string
  audio: string | null
}

let cachedVocab: VocabPack | null = null
let cachedRadicals: RadicalItem[] | null = null
let cachedEnAnki: EnAnkiItem[] | null = null

async function loadVocab(): Promise<VocabPack> {
  if (cachedVocab) return cachedVocab
  const res = await fetch('/content/vocab.json')
  if (!res.ok) throw new Error(`vocab.json: ${res.status}`)
  const data = (await res.json()) as VocabPack
  cachedVocab = data
  return data
}

async function loadRadicals(): Promise<RadicalItem[]> {
  if (cachedRadicals) return cachedRadicals
  try {
    const res = await fetch('/personal/content/radicals.json')
    if (!res.ok) return []
    const data = (await res.json()) as RadicalItem[]
    cachedRadicals = data
    return data
  } catch {
    return []
  }
}

async function loadEnAnki(): Promise<EnAnkiItem[]> {
  if (cachedEnAnki) return cachedEnAnki
  try {
    const res = await fetch('/personal/content/en_anki.json')
    if (!res.ok) return []
    const data = (await res.json()) as EnAnkiItem[]
    cachedEnAnki = data
    return data
  } catch {
    return []
  }
}

export function Words({ onWrite }: { onWrite: (char: string) => void }) {
  const { t, pack, cards, strokes } = useApp()
  const enVoice = useEnglishVoice()
  const [langTab, setLangTab] = useState<'zh' | 'en'>('zh')
  const [q, setQ] = useState('')
  // Opens on the level being studied: the first one with words still to start.
  const [level, setLevel] = useState<number | 'modern' | 'phrases' | 'radicals'>(() => (pack.levels.find((l) => l.words.some((w) => !cards.has(w.id))) ?? pack.levels[0]).level)
  const [enTab, setEnTab] = useState<'words' | 'phrases' | '4000' | 'ielts' | 'collocations' | 'chunks'>('words')
  const [vocab, setVocab] = useState<VocabPack | null>(cachedVocab)
  const [vocabErr, setVocabErr] = useState(false)
  const [radicals, setRadicals] = useState<RadicalItem[]>(cachedRadicals ?? [])
  const [enAnki, setEnAnki] = useState<EnAnkiItem[]>(cachedEnAnki ?? [])

  const [open, setOpen] = useState<Word | null>(null)
  const [openZhExtra, setOpenZhExtra] = useState<ZhExtra | null>(null)
  const [openEnExtra, setOpenEnExtra] = useState<EnExtra | null>(null)
  const [openEnAnki, setOpenEnAnki] = useState<EnAnkiItem | null>(null)
  const [openRadical, setOpenRadical] = useState<RadicalItem | null>(null)
  const [showNuances, setShowNuances] = useState(false)
  const [nuanceTab, setNuanceTab] = useState<'all' | 'zh' | 'en'>('all')
  const [nuanceQ, setNuanceQ] = useState('')

  const dialog = useRef<HTMLDialogElement>(null)
  const extraDialog = useRef<HTMLDialogElement>(null)
  const radicalDialog = useRef<HTMLDialogElement>(null)
  const nuancesDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!vocab) {
      loadVocab()
        .then((v) => { setVocab(v); setVocabErr(false) })
        .catch(() => setVocabErr(true))
    }
    if (!cachedRadicals) {
      loadRadicals().then(setRadicals)
    }
    if (!cachedEnAnki) {
      loadEnAnki().then(setEnAnki)
    }
  }, [vocab])

  const radicalByChar = useMemo(() => {
    const map = new Map<string, RadicalItem>()
    for (const r of radicals) {
      for (const ch of r.chars) {
        if (!map.has(ch)) map.set(ch, r)
      }
    }
    return map
  }, [radicals])

  const index = useMemo(
    () => pack.words.map((w) => ({ w, py: fold(wordPinyin(w.syl)), meaning: flat([...w.en, ...(w.vi ?? [])].join(' ')) })),
    [pack],
  )
  const shown = useMemo(
    () => (typeof level === 'number' ? new Set(pack.levels.find((l) => l.level === level)?.words ?? []) : new Set<Word>()),
    [pack, level],
  )
  const key = q.trim()
  const list = key
    ? index.filter(({ w, py, meaning }) => w.hanzi.includes(key) || (flat(key).trim() !== '' && (py.startsWith(fold(key)) || meaning.includes(flat(key).trimEnd()))))
    : index.filter(({ w }) => shown.has(w))

  const zhExtras = useMemo(() => {
    if (!vocab) return []
    const all = [...vocab.zhWords, ...vocab.zhPhrases]
    if (key) {
      const k = fold(key)
      const fl = flat(key).trim()
      return all.filter((x) => x.zh.includes(key) || (k && fold(x.pinyin).startsWith(k)) || (fl && flat(x.en.join(' ')).includes(fl)))
    }
    if (level === 'modern') return vocab.zhWords
    if (level === 'phrases') return vocab.zhPhrases
    return []
  }, [vocab, key, level])

  const filteredRadicals = useMemo(() => {
    if (!radicals.length) return []
    if (!key) return level === 'radicals' ? radicals : []
    const k = fold(key)
    const fl = flat(key).trim()
    return radicals.filter((r) =>
      r.radical.includes(key) ||
      r.chars.some((c) => key.includes(c)) ||
      (k && fold(r.pinyin).startsWith(k)) ||
      (fl && flat(`${r.short} ${r.detail} ${r.rhyme}`).includes(fl)),
    )
  }, [radicals, key, level])

  const enExtras = useMemo(() => {
    if (!vocab) return []
    const all = [...vocab.enWords, ...vocab.enPhrases]
    if (key) {
      const k = key.toLowerCase()
      return all.filter((x) => x.word.toLowerCase().includes(k) || x.example.en.toLowerCase().includes(k))
    }
    return enTab === 'words' ? vocab.enWords : enTab === 'phrases' ? vocab.enPhrases : []
  }, [vocab, key, enTab])

  const enAnkiList = useMemo(() => {
    if (!enAnki.length) return []
    if (key) {
      const k = key.toLowerCase()
      return enAnki.filter((x) => x.word.toLowerCase().includes(k) || x.vi.toLowerCase().includes(k) || x.en.toLowerCase().includes(k)).slice(0, 200)
    }
    if (enTab === 'words' || enTab === 'phrases') return []
    return enAnki.filter((x) => x.deck === enTab)
  }, [enAnki, key, enTab])

  useEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])

  useEffect(() => {
    if (openZhExtra || openEnExtra || openEnAnki) extraDialog.current?.showModal()
  }, [openZhExtra, openEnExtra, openEnAnki])

  useEffect(() => {
    if (openRadical) radicalDialog.current?.showModal()
  }, [openRadical])

  useEffect(() => {
    if (showNuances) nuancesDialog.current?.showModal()
  }, [showNuances])

  const filteredNuances = useMemo(() => {
    const k = nuanceQ.trim().toLowerCase()
    return NUANCES.filter((n) => {
      if (nuanceTab === 'zh' && n.kind !== 'zh') return false
      if (nuanceTab === 'en' && n.kind === 'zh') return false
      if (!k) return true
      return (
        n.title.toLowerCase().includes(k) ||
        n.vi.toLowerCase().includes(k) ||
        n.en.toLowerCase().includes(k) ||
        n.example.toLowerCase().includes(k) ||
        n.zhLinks.some((z) => z.includes(nuanceQ.trim()))
      )
    })
  }, [nuanceTab, nuanceQ])

  const now = Date.now()
  const status = (w: Word) => {
    const c = cards.get(w.id)
    return !c ? 'stNew' : isDue(c, now) ? 'stDue' : 'stKnown'
  }
  const card = open && cards.get(open.id)

  const matchingRadicals = (hanzi: string) => {
    const seen = new Set<string>()
    const out: RadicalItem[] = []
    for (const ch of [...hanzi]) {
      const r = radicalByChar.get(ch)
      if (r && !seen.has(r.id)) {
        seen.add(r.id)
        out.push(r)
      }
    }
    return out
  }

  return (
    <main className="words">
      <div className="units" role="group" aria-label={t('words')}>
        <button type="button" className="tab" aria-pressed={langTab === 'zh'} onClick={() => setLangTab('zh')}>{t('zhTab')}</button>
        <button type="button" className="tab" aria-pressed={langTab === 'en'} onClick={() => setLangTab('en')}>{t('enTab')}</button>
      </div>

      <div className="words-bar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} />
        <button type="button" className="ghost" onClick={() => setShowNuances(true)}>{t('nuancesBtn')}</button>
      </div>

      {langTab === 'zh' && !key && (
        <div className="units" role="group" aria-label="HSK">
          {pack.levels.map((l) => (
            <button type="button" key={l.level} className="tab" aria-pressed={l.level === level} onClick={() => setLevel(l.level)}>HSK {l.level}</button>
          ))}
          <button type="button" className="tab" aria-pressed={level === 'modern'} onClick={() => setLevel('modern')}>{t('zhModern')}</button>
          <button type="button" className="tab" aria-pressed={level === 'phrases'} onClick={() => setLevel('phrases')}>{t('zhPhrases')}</button>
          {radicals.length > 0 && (
            <button type="button" className="tab" aria-pressed={level === 'radicals'} onClick={() => setLevel('radicals')}>{t('radicalsTab')}</button>
          )}
        </div>
      )}

      {langTab === 'en' && !key && (
        <div className="units" role="group" aria-label={t('enTab')}>
          <button type="button" className="tab" aria-pressed={enTab === 'words'} onClick={() => setEnTab('words')}>{t('enWords')}</button>
          <button type="button" className="tab" aria-pressed={enTab === 'phrases'} onClick={() => setEnTab('phrases')}>{t('enPhrases')}</button>
          {enAnki.length > 0 && (
            <>
              <button type="button" className="tab" aria-pressed={enTab === '4000'} onClick={() => setEnTab('4000')}>{t('enAnki4000')}</button>
              <button type="button" className="tab" aria-pressed={enTab === 'ielts'} onClick={() => setEnTab('ielts')}>{t('enAnkiIelts')}</button>
              <button type="button" className="tab" aria-pressed={enTab === 'collocations'} onClick={() => setEnTab('collocations')}>{t('enAnkiCol')}</button>
              <button type="button" className="tab" aria-pressed={enTab === 'chunks'} onClick={() => setEnTab('chunks')}>{t('enAnkiChunks')}</button>
            </>
          )}
        </div>
      )}

      {vocabErr && (langTab === 'en' || level === 'modern' || level === 'phrases') && (
        <p className="alert" role="alert">{t('vocabLoadErr')}</p>
      )}

      {langTab === 'zh' && (
        <>
          {list.length === 0 && zhExtras.length === 0 && filteredRadicals.length === 0 && <p className="note">{t('none')}</p>}

          {filteredRadicals.length > 0 && (
            <ul className="radicals-grid">
              {filteredRadicals.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setOpenRadical(r)}>
                    {r.images[0] && <img src={r.images[0]} alt={r.short || r.radical} loading="lazy" />}
                    <span className="hz" lang="zh-CN">{r.radical}</span>
                    <span className="py">{r.pinyin}</span>
                    <span className="note">{r.short}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {(list.length > 0 || zhExtras.length > 0) && (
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
              {zhExtras.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => setOpenZhExtra(x)}>
                    <span className="hz" lang="zh-CN">{x.zh}</span>
                    <span className="py">{x.pinyin}</span>
                    <span className="en">{x.en.join('; ')}</span>
                    <span className="st">{x.kind === 'phrase' ? t('zhPhrases') : t('zhModern')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {langTab === 'en' && (
        <>
          {enExtras.length === 0 && enAnkiList.length === 0 && !vocabErr && vocab && <p className="note">{t('none')}</p>}
          <ul className="wordlist">
            {enExtras.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => setOpenEnExtra(x)}>
                  <span className="hz" lang="en">{x.word}</span>
                  <span className="py">{x.pos}</span>
                  <span className="en" lang="en">{x.example.en}</span>
                  <span className="st">{x.level}</span>
                </button>
              </li>
            ))}
            {enAnkiList.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => setOpenEnAnki(x)}>
                  <span className="hz" lang="en">{x.word}</span>
                  <span className="py">{x.ipa}</span>
                  <span className="en">{x.vi || x.en || x.ex}</span>
                  <span className="st">{x.deck}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <dialog ref={dialog} onClose={() => setOpen(null)} onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
        {open && (
          <section className="card">
            <Headword word={open} reading />
            <Sketch terms={[open.hanzi, ...open.en, ...(open.vi ?? [])]} label={open.hanzi} />
            {matchingRadicals(open.hanzi).length > 0 && (
              <div className="radical-chips">
                <span className="note">{t('radicalsTab')}:</span>
                {matchingRadicals(open.hanzi).map((r) => (
                  <button key={r.id} type="button" className="ghost" onClick={() => { dialog.current?.close(); setOpenRadical(r) }}>
                    <span lang="zh-CN">{r.radical}</span> ({r.short})
                  </button>
                ))}
              </div>
            )}
            <div className="center"><Listen text={open.hanzi} audio={open.audio} label /></div>
            <Meaning word={open} />
            {card && !isDue(card, now) && (
              <p className="note">{t('nextReview', dayOf(card.card.due.getTime()) - dayOf(now))}</p>
            )}
            <footer className="actions">
              {[...new Set(open.hanzi)].filter((c) => strokes[c]).map((c) => (
                <button type="button" key={c} className="ghost" onClick={() => onWrite(c)}>{t('writeChar', c)}</button>
              ))}
              <button type="button" className="ghost" onClick={() => dialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
      </dialog>

      <dialog ref={extraDialog} onClose={() => { setOpenZhExtra(null); setOpenEnExtra(null); setOpenEnAnki(null) }} onClick={(e) => e.target === e.currentTarget && extraDialog.current?.close()}>
        {openZhExtra && (
          <section className="card">
            <h2 className="hz" lang="zh-CN">{openZhExtra.zh}</h2>
            <p className="py">{openZhExtra.pinyin}</p>
            <p className="gloss">{openZhExtra.en.join('; ')}</p>
            <Sketch terms={[openZhExtra.zh, ...openZhExtra.en, openZhExtra.example.zh, openZhExtra.example.en]} label={openZhExtra.zh} />
            {matchingRadicals(openZhExtra.zh).length > 0 && (
              <div className="radical-chips">
                <span className="note">{t('radicalsTab')}:</span>
                {matchingRadicals(openZhExtra.zh).map((r) => (
                  <button key={r.id} type="button" className="ghost" onClick={() => { extraDialog.current?.close(); setOpenRadical(r) }}>
                    <span lang="zh-CN">{r.radical}</span> ({r.short})
                  </button>
                ))}
              </div>
            )}
            <div className="listen">
              <button type="button" className="ghost" onClick={() => void speak(openZhExtra.zh)}>{t('listen')}</button>
              <button type="button" className="ghost" onClick={() => void speak(openZhExtra.zh, undefined, true)}>{t('slow')}</button>
            </div>
            <div className="meaning">
              <p className="note">{t('exampleLabel')}</p>
              <p lang="zh-CN">{openZhExtra.example.zh}</p>
              <p lang="en">{openZhExtra.example.en}</p>
              <div className="listen">
                <button type="button" className="quiet" onClick={() => void speak(openZhExtra.example.zh)}>{t('listen')}</button>
              </div>
              <p className="note">Tatoeba: {openZhExtra.example.by}</p>
            </div>
            <footer className="actions">
              {[...new Set(openZhExtra.zh)].filter((c) => strokes[c]).map((c) => (
                <button type="button" key={c} className="ghost" onClick={() => onWrite(c)}>{t('writeChar', c)}</button>
              ))}
              <button type="button" className="ghost" onClick={() => extraDialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
        {openEnExtra && (
          <section className="card">
            <h2 lang="en">{openEnExtra.word}</h2>
            <p className="note">{openEnExtra.pos} · CEFR {openEnExtra.level}</p>
            <Sketch terms={[openEnExtra.word, openEnExtra.example.en]} label={openEnExtra.word} />
            <div className="listen">
              <button type="button" className="ghost" disabled={!enVoice} onClick={() => speakEnglish(openEnExtra.word)}>{t('listen')}</button>
              <button type="button" className="ghost" disabled={!enVoice} onClick={() => speakEnglish(openEnExtra.word, true)}>{t('slow')}</button>
            </div>
            <div className="meaning">
              <p className="note">{t('exampleLabel')}</p>
              <p lang="en">{openEnExtra.example.en}</p>
              <div className="listen">
                <button type="button" className="quiet" disabled={!enVoice} onClick={() => speakEnglish(openEnExtra.example.en)}>{t('listen')}</button>
              </div>
              <p className="note">Tatoeba: {openEnExtra.example.by}</p>
            </div>
            <footer className="actions">
              <button type="button" className="ghost" onClick={() => extraDialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
        {openEnAnki && (
          <section className="card">
            <h2 lang="en">{openEnAnki.word}</h2>
            {openEnAnki.ipa && <p className="py">{openEnAnki.ipa}</p>}
            <div className="listen">
              <button type="button" className="ghost" disabled={!openEnAnki.audio && !enVoice} onClick={() => { if (openEnAnki.audio) void play(openEnAnki.audio); else speakEnglish(openEnAnki.word) }}>{t('listen')}</button>
              {enVoice && <button type="button" className="ghost" onClick={() => speakEnglish(openEnAnki.word, true)}>{t('slow')}</button>}
            </div>
            <div className="meaning">
              {openEnAnki.vi && <p className="gloss">{openEnAnki.vi}</p>}
              {openEnAnki.en && <p lang="en">{openEnAnki.en}</p>}
              {openEnAnki.ex && (
                <>
                  <p className="note">{t('exampleLabel')}</p>
                  <p lang="en">{openEnAnki.ex}</p>
                </>
              )}
            </div>
            <footer className="actions">
              <button type="button" className="ghost" onClick={() => extraDialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
      </dialog>

      <dialog ref={radicalDialog} onClose={() => setOpenRadical(null)} onClick={(e) => e.target === e.currentTarget && radicalDialog.current?.close()}>
        {openRadical && (
          <section className="card">
            <div className="radical-head">
              <h2 className="hz" lang="zh-CN">{openRadical.radical}</h2>
              <span className="py">{openRadical.pinyin}</span>
              <span className="note">#{openRadical.num} · {t('radicalStrokes', openRadical.strokes)}</span>
            </div>
            <p className="gloss">{openRadical.short}</p>
            <div className="listen">
              <button type="button" className="ghost" onClick={() => void speak(openRadical.chars[0] ?? openRadical.radical, openRadical.audio ?? undefined)}>{t('listen')}</button>
            </div>
            {(openRadical.images.length > 0 || openRadical.gif) && (
              <div>
                <p className="note">{t('radicalWhy')}</p>
                <div className="radical-images">
                  {openRadical.images.map((src, i) => <img key={i} src={src} alt={openRadical.short || openRadical.radical} />)}
                  {openRadical.gif && <img src={openRadical.gif} alt={openRadical.radical} />}
                </div>
              </div>
            )}
            {openRadical.detail && <p>{openRadical.detail}</p>}
            {openRadical.rhyme && (
              <p className="note"><strong>{t('radicalRhyme')}:</strong> {openRadical.rhyme}</p>
            )}
            <footer className="actions">
              {openRadical.chars.filter((c) => strokes[c]).map((c) => (
                <button type="button" key={c} className="ghost" onClick={() => { radicalDialog.current?.close(); onWrite(c) }}>{t('writeChar', c)}</button>
              ))}
              <button type="button" className="ghost" onClick={() => radicalDialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
      </dialog>

      <dialog ref={nuancesDialog} className="nuances-dialog" onClose={() => setShowNuances(false)} onClick={(e) => e.target === e.currentTarget && nuancesDialog.current?.close()}>
        {showNuances && (
          <section className="card">
            <h2>{t('nuancesBtn')}</h2>
            <input type="search" value={nuanceQ} onChange={(e) => setNuanceQ(e.target.value)} placeholder={t('searchNuances')} aria-label={t('searchNuances')} />
            <div className="units" role="group" aria-label={t('nuancesBtn')}>
              <button type="button" className="tab" aria-pressed={nuanceTab === 'all'} onClick={() => setNuanceTab('all')}>{t('nuancesAll')}</button>
              <button type="button" className="tab" aria-pressed={nuanceTab === 'zh'} onClick={() => setNuanceTab('zh')}>{t('nuancesZh')}</button>
              <button type="button" className="tab" aria-pressed={nuanceTab === 'en'} onClick={() => setNuanceTab('en')}>{t('nuancesEn')}</button>
            </div>
            <div className="nuances-list">
              {filteredNuances.length === 0 ? <p className="note">{t('none')}</p> : filteredNuances.map((item) => <NuanceCard key={item.id} item={item} />)}
            </div>
            <footer className="actions">
              <button type="button" className="ghost" onClick={() => nuancesDialog.current?.close()}>{t('close')}</button>
            </footer>
          </section>
        )}
      </dialog>
    </main>
  )
}
