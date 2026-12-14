import { useEffect, useRef, useState } from 'react'
import { stop } from '../lib/audio'
import { useApp } from './app-context'

// The learner's own course tapes, served from the `personal` folder by the local
// server. They are not part of the app: a published build finds none and shows nothing.
const FILE = /^Module (\d+) (\w+) - (?:Unit (\d+) - Tape \d+([CPD])-(\d)|(Review Units .*|Criterion Test))\.mp3$/
const TOPIC: Record<string, 'orn' | 'bio' | 'mon' | 'dir'> = { ORN: 'orn', BIO: 'bio', MON: 'mon', DIR: 'dir' }
const KEY = 'twotongues.tapes'

type Tape = { file: string; module: string; unit: string; kind: string; part: string }

const positions = (): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}

export function Tapes() {
  const { t } = useApp()
  const [tapes, setTapes] = useState<Tape[]>([])
  const [unit, setUnit] = useState<string | null>(null)
  const [file, setFile] = useState<string | null>(null)
  const player = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    fetch('/personal/index.json')
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? (r.json() as Promise<string[]>) : []))
      .then((files) => setTapes(files.flatMap((f) => {
        const m = FILE.exec(f)
        return m ? [{ file: f, module: m[2], unit: m[3] ?? '', kind: m[4] ?? '', part: m[5] ?? m[6] }] : []
      })))
      .catch(() => {})
  }, [])

  if (!tapes.length) return null
  const modules = [...new Set(tapes.map((x) => x.module))]
  const label = (x: Tape) => (x.kind ? `${t(`tape${x.kind as 'C' | 'P' | 'D'}`)} ${x.part}` : x.part.replace('Review Units', t('review')).replace('Criterion Test', t('test')))
  const save = () => {
    const el = player.current
    if (el && file) localStorage.setItem(KEY, JSON.stringify({ ...positions(), [file]: el.ended ? 0 : Math.floor(el.currentTime) }))
  }

  return (
    <section className="tapes">
      <h2>{t('tapes')}</h2>
      <p className="note">{t('tapesNote')}</p>
      {file && (
        <div className="player">
          <p>{t(TOPIC[tapes.find((x) => x.file === file)!.module])}, {label(tapes.find((x) => x.file === file)!)}</p>
          <audio
            key={file} ref={player} controls autoPlay preload="metadata" src={`/personal/${encodeURIComponent(file)}`}
            onPlay={stop} onPause={save} onEnded={save}
            onTimeUpdate={(e) => { if (Math.floor(e.currentTarget.currentTime) % 10 === 0) save() }}
            onLoadedMetadata={(e) => { e.currentTarget.currentTime = positions()[file] ?? 0 }}
          />
        </div>
      )}
      {modules.map((m) => {
        const units = [...new Set(tapes.filter((x) => x.module === m).map((x) => x.unit))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
        return (
          <div key={m} className="module">
            <h3>{t(TOPIC[m])}</h3>
            <div className="units">
              {units.map((u) => {
                const id = `${m}${u}`
                return <button type="button" key={id} className="tab" aria-pressed={unit === id} onClick={() => setUnit(unit === id ? null : id)}>{u ? t('lesson', Number(u)) : t('reviewAll')}</button>
              })}
            </div>
            {unit?.startsWith(m) && (
              <ul className="parts">
                {tapes.filter((x) => `${x.module}${x.unit}` === unit).map((x) => (
                  <li key={x.file}><button type="button" className="quiet" aria-current={x.file === file || undefined} onClick={() => setFile(x.file)}>{label(x)}</button></li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </section>
  )
}
