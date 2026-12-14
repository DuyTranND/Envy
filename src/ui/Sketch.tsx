import type { ReactNode } from 'react'

type SketchDef = {
  id: string
  /** Chinese terms or English keywords that match this illustration. */
  keys: string[]
  draw: () => ReactNode
}

const S = { stroke: 'var(--ink)', strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
const ACCENT = { stroke: 'var(--cover)', strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
const TINT = { fill: '#dfebe3', stroke: 'var(--ink)', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

const SKETCHES: SketchDef[] = [
  {
    id: 'coffee',
    keys: ['咖啡', 'coffee', 'cup', '茶', 'tea', '喝', 'drink'],
    draw: () => (
      <>
        <path d="M78 58h62v38a24 24 0 0 1-24 24h-14a24 24 0 0 1-24-24V58z" {...TINT} />
        <path d="M140 68h14a12 12 0 0 1 0 24h-14" {...S} />
        <path d="M62 122h94" {...S} />
        <path d="M95 45c-4-8 6-14 2-22M110 45c-4-8 6-14 2-22M125 45c-4-8 6-14 2-22" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'book',
    keys: ['书', '看书', '读书', 'book', 'read', 'library', 'study', '学习'],
    draw: () => (
      <>
        <path d="M120 46c-18-10-42-10-58 0v68c16-10 40-10 58 0" {...TINT} />
        <path d="M120 46c18-10 42-10 58 0v68c-16-10-40-10-58 0" {...TINT} />
        <path d="M120 46v68" {...S} />
        <path d="M74 60c10-4 22-4 32 0M74 74c10-4 22-4 32 0M134 60c10-4 22-4 32 0M134 74c10-4 22-4 32 0" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'home',
    keys: ['家', '房子', 'home', 'house', 'apartment', 'room'],
    draw: () => (
      <>
        <path d="M58 68L120 26l62 42" {...ACCENT} />
        <path d="M72 60v58h96V60" {...TINT} />
        <rect x="106" y="82" width="28" height="36" rx="2" {...S} />
        <rect x="82" y="74" width="16" height="16" {...S} />
        <rect x="142" y="74" width="16" height="16" {...S} />
      </>
    ),
  },
  {
    id: 'cat',
    keys: ['猫', 'cat', 'kitten'],
    draw: () => (
      <>
        <path d="M84 54L78 30l22 14h40l22-14-6 24c8 10 10 26 2 40-8 14-24 22-38 22s-30-8-38-22c-8-14-6-30 2-40z" {...TINT} />
        <circle cx="105" cy="70" r="3" fill="var(--ink)" />
        <circle cx="135" cy="70" r="3" fill="var(--ink)" />
        <path d="M116 80l4 4 4-4" {...S} />
        <path d="M68 74h22M68 82h22M150 74h22M150 82h22" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'dog',
    keys: ['狗', 'dog', 'puppy'],
    draw: () => (
      <>
        <path d="M86 52c-16 0-24 14-22 30 1 8 8 12 14 8l8-8" {...TINT} />
        <path d="M154 52c16 0 24 14 22 30-1 8-8 12-14 8l-8-8" {...TINT} />
        <ellipse cx="120" cy="72" rx="34" ry="30" {...TINT} />
        <circle cx="107" cy="66" r="3.2" fill="var(--ink)" />
        <circle cx="133" cy="66" r="3.2" fill="var(--ink)" />
        <ellipse cx="120" cy="78" rx="6" ry="4" fill="var(--cover)" />
        <path d="M112 88c4 5 12 5 16 0" {...S} />
      </>
    ),
  },
  {
    id: 'phone',
    keys: ['手机', '电话', 'phone', 'smartphone', 'call', 'app', 'message'],
    draw: () => (
      <>
        <rect x="92" y="22" width="56" height="96" rx="10" {...TINT} />
        <rect x="99" y="34" width="42" height="66" rx="2" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="1.8" />
        <circle cx="120" cy="109" r="3.5" fill="var(--cover)" />
        <path d="M108 52h24M108 62h18" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'train',
    keys: ['火车', '地铁', '高铁', 'train', 'subway', 'station', 'rail'],
    draw: () => (
      <>
        <rect x="66" y="34" width="108" height="64" rx="12" {...TINT} />
        <rect x="78" y="46" width="36" height="24" rx="3" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="2" />
        <rect x="126" y="46" width="36" height="24" rx="3" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="2" />
        <circle cx="88" cy="84" r="5" fill="var(--cover)" />
        <circle cx="152" cy="84" r="5" fill="var(--cover)" />
        <path d="M84 98l-14 22M156 98l14 22M66 112h108" {...S} />
      </>
    ),
  },
  {
    id: 'plane',
    keys: ['飞机', '机场', 'airplane', 'plane', 'airport', 'flight', 'fly'],
    draw: () => (
      <>
        <path d="M46 82l148-34-18 18-48 16 14 30-14 4-22-26-34 10-12 16-10-4 8-18-12-12z" {...TINT} />
        <path d="M52 114h40M130 118h54" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'rain',
    keys: ['雨', '下雨', 'rain', 'umbrella', 'weather', '天气'],
    draw: () => (
      <>
        <path d="M74 68a24 24 0 0 1 46-8 20 20 0 0 1 36 12H74z" {...TINT} />
        <path d="M86 84l-6 18M108 84l-6 18M130 84l-6 18M150 84l-6 18" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'clock',
    keys: ['时间', '点', '分钟', '小时', 'clock', 'time', 'alarm clock', 'late', 'early'],
    draw: () => (
      <>
        <circle cx="120" cy="70" r="42" {...TINT} />
        <path d="M120 46v24l18 10" {...ACCENT} />
        <circle cx="120" cy="70" r="3" fill="var(--ink)" />
      </>
    ),
  },
  {
    id: 'bicycle',
    keys: ['自行车', '骑车', 'bicycle', 'bike', 'cycle'],
    draw: () => (
      <>
        <circle cx="76" cy="92" r="24" {...S} />
        <circle cx="164" cy="92" r="24" {...S} />
        <path d="M76 92l34-36h36l18 36M110 56l14 36h40M100 50h20M142 48h16" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'food',
    keys: ['吃', '饭', '菜', 'food', 'eat', 'meal', 'dinner', 'lunch', 'breakfast', 'restaurant'],
    draw: () => (
      <>
        <path d="M72 72h96a48 44 0 0 1-96 0z" {...TINT} />
        <path d="M90 116h60" {...S} />
        <path d="M148 34l-22 38M164 38l-28 34" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'music',
    keys: ['音乐', '歌', '唱', 'music', 'song', 'sing', 'listen', '听'],
    draw: () => (
      <>
        <path d="M98 94V40l58-12v54" {...ACCENT} />
        <ellipse cx="86" cy="96" rx="13" ry="9" {...TINT} />
        <ellipse cx="144" cy="84" rx="13" ry="9" {...TINT} />
      </>
    ),
  },
  {
    id: 'money',
    keys: ['钱', '买', '卖', '银行', 'money', 'bank', 'bank account', 'pay', 'buy', 'price'],
    draw: () => (
      <>
        <rect x="64" y="42" width="112" height="58" rx="8" {...TINT} />
        <circle cx="120" cy="71" r="16" fill="var(--sheet)" stroke="var(--cover)" strokeWidth="2.5" />
        <path d="M120 61v20M114 66h12M114 76h12" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'car',
    keys: ['车', '汽车', '出租车', '公交车', 'car', 'bus', 'bus stop', 'taxi', 'drive'],
    draw: () => (
      <>
        <path d="M62 84l14-28h76l18 28h12v22H52V84h10z" {...TINT} />
        <circle cx="84" cy="108" r="12" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="2.5" />
        <circle cx="156" cy="108" r="12" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="2.5" />
        <path d="M84 62h58" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'sun',
    keys: ['太阳', '天', '晴', '热', 'sun', 'sunny', 'morning', 'day', 'hot'],
    draw: () => (
      <>
        <circle cx="120" cy="70" r="24" {...TINT} />
        <path d="M120 26v12M120 102v12M76 70h12M152 70h12M89 39l9 9M142 92l9 9M151 39l-9 9M98 92l-9 9" {...ACCENT} />
      </>
    ),
  },
  {
    id: 'tree',
    keys: ['树', '花', '公园', 'tree', 'park', 'forest', 'environment', 'nature', 'plant'],
    draw: () => (
      <>
        <path d="M120 76v42" {...S} />
        <circle cx="120" cy="56" r="28" {...TINT} />
        <circle cx="96" cy="68" r="18" {...TINT} />
        <circle cx="144" cy="68" r="18" {...TINT} />
      </>
    ),
  },
  {
    id: 'work',
    keys: ['工作', '上班', '电脑', '加班', 'work', 'job', 'office', 'computer', 'laptop'],
    draw: () => (
      <>
        <rect x="74" y="34" width="92" height="58" rx="4" {...TINT} />
        <path d="M58 92h124l10 18H48l10-18z" {...TINT} />
        <path d="M90 50h60M90 62h42" {...ACCENT} />
      </>
    ),
  },
]

function findSketch(terms: string[]): SketchDef | null {
  const joined = terms.join(' ').toLowerCase()
  for (const s of SKETCHES) {
    for (const k of s.keys) {
      if (joined.includes(k.toLowerCase())) return s
    }
  }
  return null
}

export function Sketch({ terms, label }: { terms: string[]; label: string }) {
  const match = findSketch(terms)
  if (!match) return null
  return (
    <figure className="sketch">
      <svg viewBox="0 0 240 136" role="img" aria-label={label}>
        {match.draw()}
      </svg>
    </figure>
  )
}
