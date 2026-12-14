import { useMemo, useState } from 'react'
import { NUANCES } from '../lib/nuances'
import { speakEnglish } from '../lib/speech'
import { useApp } from './app-context'
import { EnglishTyping } from './EnglishTyping'
import { NuanceCard } from './Hanzi'

export function English() {
  const { t } = useApp()
  const [tab, setTab] = useState<'typing' | 'traps'>('typing')
  const [q, setQ] = useState('')

  const enNuances = useMemo(() => {
    const k = q.trim().toLowerCase()
    return NUANCES.filter((n) => {
      if (n.kind === 'zh') return false
      if (!k) return true
      return (
        n.title.toLowerCase().includes(k) ||
        n.vi.toLowerCase().includes(k) ||
        n.en.toLowerCase().includes(k) ||
        n.example.toLowerCase().includes(k)
      )
    })
  }, [q])

  return (
    <main className="writing">
      <h1 className="bi-heading">English <small lang="zh-CN">英语</small></h1>
      <div className="units" role="group" aria-label={t('enTrackTitle')}>
        <button type="button" className="tab tab-bi" aria-pressed={tab === 'typing'} onClick={() => setTab('typing')}>
          <span>Listening &amp; Typing</span>
          <small lang="zh-CN">听写与打字</small>
        </button>
        <button type="button" className="tab tab-bi" aria-pressed={tab === 'traps'} onClick={() => setTab('traps')}>
          <span>Phrasal Verbs &amp; Confusables</span>
          <small lang="zh-CN">易混词与短语</small>
        </button>
      </div>

      {tab === 'typing' ? (
        <EnglishTyping />
      ) : (
        <section className="zh-typing">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchNuances')}
            aria-label={t('searchNuances')}
          />
          <div className="en-traps-list">
            {enNuances.length === 0 ? (
              <p className="note">{t('none')}</p>
            ) : (
              enNuances.map((item) => (
                <div key={item.id} className="en-trap-card">
                  <NuanceCard item={item} />
                  <div className="en-trap-audio">
                    <button
                      type="button"
                      className="quiet"
                      onClick={() => void speakEnglish(item.example.split('(')[0].split('·')[0].trim())}
                    >
                      {t('listen')}
                    </button>
                    <button
                      type="button"
                      className="quiet"
                      onClick={() => void speakEnglish(item.example.split('(')[0].split('·')[0].trim(), true)}
                    >
                      {t('slow')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </main>
  )
}
