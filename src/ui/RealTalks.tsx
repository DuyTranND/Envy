import { useEffect, useRef, useState } from 'react'
import { stop } from '../lib/audio'
import { useApp } from './app-context'

type RealTalkItem = {
  id: string
  lang: 'zh' | 'en'
  title: string
  note: string
  audio: string
  lines: number
}

type TranscriptLine = [number, number, string, string]

export function RealTalks() {
  const { t } = useApp()
  const [items, setItems] = useState<RealTalkItem[]>([])
  const [tab, setTab] = useState<'zh' | 'en'>('zh')
  const [picked, setPicked] = useState<RealTalkItem | null>(null)
  const [lines, setLines] = useState<TranscriptLine[]>([])
  const [nowSec, setNowSec] = useState(0)
  const player = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    fetch('/personal/real/index.json')
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? (r.json() as Promise<RealTalkItem[]>) : []))
      .then(setItems)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!picked) {
      setLines([])
      return
    }
    let alive = true
    fetch(`/personal/real/transcripts/${encodeURIComponent(picked.id)}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<TranscriptLine[]>) : []))
      .then((data) => alive && setLines(data))
      .catch(() => alive && setLines([]))
    return () => { alive = false }
  }, [picked])

  if (!items.length) return null

  const zhCount = items.filter((x) => x.lang === 'zh').length
  const enCount = items.filter((x) => x.lang === 'en').length
  const shown = items.filter((x) => x.lang === tab)

  const seekTo = (sec: number) => {
    const el = player.current
    if (!el) return
    el.currentTime = sec
    void el.play().catch(() => {})
  }

  return (
    <section className="tapes corp-talks">
      <h2>{t('corpTitle')}</h2>
      <p className="note">{t('corpNote')}</p>

      <div className="shelf">
        <button type="button" className="tab" aria-pressed={tab === 'zh'} onClick={() => setTab('zh')}>
          {t('corpZh', zhCount)}
        </button>
        <button type="button" className="tab" aria-pressed={tab === 'en'} onClick={() => setTab('en')}>
          {t('corpEn', enCount)}
        </button>
      </div>

      {picked && (
        <div className="player corp-player">
          <div className="corp-head">
            <strong>{picked.title}</strong>
            <button type="button" className="quiet" onClick={() => setPicked(null)}>{t('close')}</button>
          </div>
          <p className="note">{picked.note}</p>
          <audio
            key={picked.id}
            ref={player}
            controls
            autoPlay
            preload="metadata"
            src={`/personal/real/audio/${encodeURIComponent(picked.audio)}`}
            onPlay={stop}
            onTimeUpdate={(e) => setNowSec(e.currentTarget.currentTime)}
          />
          {lines.length > 0 && (
            <ol className="corp-lines">
              {lines.map(([from, to, who, text], i) => {
                const active = nowSec >= from && nowSec <= to
                return (
                  <li key={i} className={active ? 'now' : undefined}>
                    <button type="button" onClick={() => seekTo(from)}>
                      <span className="who">{who}</span>
                      <span lang={picked.lang === 'zh' ? 'zh-CN' : 'en'}>{text}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      )}

      <ul className="parts corp-list">
        {shown.map((item) => (
          <li key={item.id}>
            <button type="button" className="quiet" aria-current={picked?.id === item.id || undefined} onClick={() => setPicked(item)}>
              {item.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
