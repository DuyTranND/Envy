import { useEffect, useRef, useState } from 'react'
import type { T } from '../i18n'
import { heading, lengthOf, type Fault, type Path, type Point } from '../lib/strokes'
import type { StrokeData } from '../lib/types'

/** One written stroke and when the pen went down and up. */
export type Ink = { path: Path; from: number; to: number }

// The square shows the stroke data's space at four fifths, as `Square` does.
const PLACE = 'translate(102 819) scale(.8 -.8)'
const line = (p: Path) => `M${p.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}`
const Guide = () => <path className="guide" d="M512 0V1024M0 512H1024" />

function Mark({ at: [x, y], text, bad }: { at: Point; text: string; bad?: boolean }) {
  return (
    <g className={bad ? 'mark bad' : 'mark'} transform={`translate(${x} ${y}) scale(1 -1)`}>
      {bad ? <rect x="-46" y="-40" width="92" height="80" rx="8" /> : <circle r="38" />}
      <text y="19" textAnchor="middle">{text}</text>
    </g>
  )
}

/** The standard character, up to `shown` strokes, numbered in writing order. */
export function Model({ data, shown = Infinity, numbers, faint }: { data: StrokeData; shown?: number; numbers?: boolean; faint?: boolean }) {
  return (
    <g transform={PLACE} className={faint ? 'faint' : undefined}>
      {data.strokes.map((d, i) => i < shown && <path key={i} d={d} />)}
      {numbers && data.medians.map((m, i) => i < shown && <Mark key={i} at={m[0] as Point} text={String(i + 1)} />)}
    </g>
  )
}

/** What the learner wrote. Faulty strokes are red and their number is boxed. */
export function Written({ ink, faults, shown = Infinity, numbers }: { ink: Ink[]; faults?: Fault[]; shown?: number; numbers?: boolean }) {
  const bad = new Set(faults?.flatMap((f) => ('at' in f ? [f.at - 1] : [])))
  return (
    <g transform={PLACE} className="hand">
      {ink.map((s, i) => i < shown && <path key={i} className={bad.has(i) ? 'bad' : undefined} d={line(s.path)} />)}
      {numbers && ink.map((s, i) => i < shown && <Mark key={i} at={s.path[0]} text={bad.has(i) ? `${i + 1}!` : String(i + 1)} bad={bad.has(i)} />)}
    </g>
  )
}

export function Sheet({ children, label }: { children?: React.ReactNode; label?: string }) {
  return (
    <span className="square">
      <svg viewBox="0 0 1024 1024" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><Guide />{children}</svg>
    </span>
  )
}

/** A practice square to write in with mouse, finger or pen. */
export function Pad({ ink, onStroke, children, label }: { ink: Ink[]; onStroke: (s: Ink) => void; children?: React.ReactNode; label: string }) {
  const [live, setLive] = useState<Path | null>(null)
  const pen = useRef<{ id: number; path: Path; from: number } | null>(null)

  const point = (e: React.PointerEvent): Point => {
    const r = e.currentTarget.getBoundingClientRect()
    return [(((e.clientX - r.left) / r.width) * 1024 - 102) / 0.8, (819 - ((e.clientY - r.top) / r.height) * 1024) / 0.8]
  }
  const down = (e: React.PointerEvent) => {
    if (pen.current || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pen.current = { id: e.pointerId, path: [point(e)], from: performance.now() }
    setLive(pen.current.path)
  }
  const drag = (e: React.PointerEvent) => {
    if (pen.current?.id !== e.pointerId) return
    pen.current.path = [...pen.current.path, point(e)]
    setLive(pen.current.path)
  }
  const up = (e: React.PointerEvent) => {
    const p = pen.current
    if (p?.id !== e.pointerId) return
    pen.current = null
    setLive(null)
    // A touch without movement is a slip, not a stroke.
    if (e.type !== 'pointercancel' && lengthOf(p.path) > 20) onStroke({ path: p.path, from: p.from, to: performance.now() })
  }
  return (
    <span className="square">
      <svg viewBox="0 0 1024 1024" className="writable" role="img" aria-label={label} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
        <Guide />
        {children}
        <Written ink={live ? [...ink, { path: live, from: 0, to: 0 }] : ink} />
      </svg>
    </span>
  )
}

/** Shows strokes one after another; `shown` is Infinity when nothing is playing. */
export function useReplay(total: number) {
  const [play, setPlay] = useState<{ shown: number; ms: number } | null>(null)
  useEffect(() => {
    if (!play) return
    const timer = setTimeout(() => setPlay(play.shown < total ? { ...play, shown: play.shown + 1 } : null), play.ms)
    return () => clearTimeout(timer)
  }, [play, total])
  return { shown: play?.shown ?? Infinity, start: (ms = 550) => setPlay({ shown: 0, ms }) }
}

export function faultText(t: T, f: Fault, data: StrokeData): string {
  switch (f.kind) {
    case 'order': return f.n === f.at ? t('fOrderPlain', f.n) : t('fOrder', f.n, f.at)
    case 'reversed': return t('fReversed', f.n, t(heading(data.medians[f.n - 1] as Path)))
    case 'shape': return t('fShape', f.n)
    case 'joined': return t('fJoined', f.n, f.to)
    case 'extra': return t('fExtra', f.at)
    case 'missing': return t('fMissing', f.n)
  }
}
