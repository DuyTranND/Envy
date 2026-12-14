import { useEffect, useState } from 'react'
import { makeBackup, mergeReviews, readBackup } from '../lib/db'
import { GATE, stats } from '../lib/stats'
import { useApp } from './app-context'
import { fetchEnglishSentences } from './EnglishTyping'

const SOURCES = [
  ['HSK 考试大纲 (2025)', 'https://www.chinesetest.cn/syllabus', ''],
  ['CC-CEDICT', 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict', 'CC BY-SA 4.0'],
  ['Tatoeba', 'https://tatoeba.org', 'CC BY 2.0 FR'],
  ['CEFR-J Vocabulary Profile', 'https://github.com/openlanguageprofiles/olp-en-cefrj', 'CC BY-SA 4.0'],
  ['audio-cmn: Yue Tan, Chen Wang, Hugo Lopez', 'https://github.com/hugolpz/audio-cmn', 'CC BY-SA'],
  ['COERLL Chinese Dialogues: Wen-Hua Teng', 'https://coerll.utexas.edu/coerll/oer/chinese-dialogues-podcast/', 'CC BY 4.0'],
  ['Make Me a Hanzi', 'https://github.com/skishore/makemeahanzi', 'Arphic Public License'],
  ['Zhi Mang Xing: The ZhiMangXing Project Authors', 'https://github.com/googlefonts/zhimangxing', 'SIL OFL 1.1'],
] as const

export function Progress() {
  const { t, pack, reviews, settings, setSettings, reload } = useApp()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [enAuthors, setEnAuthors] = useState<string[]>([])
  useEffect(() => {
    fetchEnglishSentences()
      .then((list) => setEnAuthors([...new Set(list.map((s) => s.by).filter((a) => !!a && a !== '\\N'))].sort()))
      .catch(() => { /* ignore if offline and not yet cached */ })
  }, [])
  const s = stats(reviews, Date.now())
  const pct = (n: number) => `${Math.round(n * 100)}%`
  const authors = [...new Set(Object.values(pack.sentences).flatMap((x) => [x.by, x.enBy]))]
    .filter((a) => !!a && a !== '\\N')
    .sort()

  const save = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([makeBackup(reviews)], { type: 'application/json' }))
    a.download = `twotongues-${new Date().toLocaleDateString('sv')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  }
  const load = async (file?: File) => {
    if (!file) return
    try {
      const list = readBackup(await file.text())
      await mergeReviews(list)
      await reload()
      setMsg({ ok: true, text: t('imported', list.length) })
    } catch {
      setMsg({ ok: false, text: t('badFile') })
    }
  }
  const number = (key: 'newWords' | 'newChars', max: number) => (
    <select value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: Number(e.target.value) })}>
      {Array.from({ length: max + 1 }, (_, i) => <option key={i} value={i}>{i}</option>)}
    </select>
  )

  return (
    <div className="progress">
      <section>
        <h2>{t('gate')}</h2>
        <dl className="gate">
          <div className={s.studied >= GATE.days ? 'met' : ''}>
            <dt>{t('gateDays')}</dt>
            <dd>{s.studied}</dd>
            <dd className="aim">{t('target', GATE.days)}</dd>
          </div>
          <div className={s.recall !== null && s.recall >= GATE.recall ? 'met' : ''}>
            <dt>{t('gateRecall')}</dt>
            <dd>{s.recall === null ? '–' : pct(s.recall)}</dd>
            <dd className="aim">{t('target', pct(GATE.recall))}, {s.asked ? t('answers', s.asked) : t('noRecall')}</dd>
          </div>
        </dl>
      </section>
      <section className="form">
        <h2>{t('settings')}</h2>
        <label>{t('newPerDay')}{number('newWords', 20)}</label>
        <label>{t('charsPerDay')}{number('newChars', 10)}</label>
        <label>
          {t('autoplay')}
          <input type="checkbox" checked={settings.autoplay} onChange={(e) => setSettings({ ...settings, autoplay: e.target.checked })} />
        </label>
        <label>
          {t('language')}
          <select value={settings.lang} onChange={(e) => setSettings({ ...settings, lang: e.target.value as 'vi' | 'en' })}>
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </label>
      </section>
      <section>
        <h2>{t('data')}</h2>
        <p>{t('dataNote')}</p>
        <div className="row">
          <button type="button" className="ghost" onClick={save}>{t('export')}</button>
          <label className="ghost">
            {t('import')}
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                void load(file)
              }}
            />
          </label>
        </div>
        {msg && <p className={msg.ok ? 'note' : 'alert'} role="status">{msg.text}</p>}
      </section>
      <details>
        <summary>{t('credits')}</summary>
        <ul>
          {SOURCES.map(([name, href, lic]) => (
            <li key={name}><a href={href} target="_blank" rel="noreferrer">{name}</a> {lic}</li>
          ))}
        </ul>
        <p className="authors">{t('translated')}</p>
        <p className="authors">Tatoeba: {authors.join(', ')}</p>
        {enAuthors.length > 0 && <p className="authors">{t('tpAuthors')}: {enAuthors.join(', ')}</p>}
      </details>
    </div>
  )
}
