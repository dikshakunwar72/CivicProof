// Decorative artwork shared by every page: a Himalaya ridge and survey-map contour lines.
// Both are drawn in code as SVG (no image files), so they stay sharp at any size and cost almost nothing.

type Point = [number, number]

// Ridge outlines in a 1440 × 120 box. Lower y = higher peak.
const BACK: Point[] = [
  [0, 70], [90, 48], [160, 62], [250, 22], [330, 55], [400, 40], [480, 8], [560, 52], [640, 38], [720, 60],
  [800, 18], [880, 50], [950, 34], [1040, 4], [1120, 46], [1190, 30], [1270, 58], [1350, 20], [1440, 44],
]
const MID: Point[] = [
  [0, 88], [110, 64], [200, 80], [300, 52], [390, 78], [470, 60], [560, 84], [660, 56], [760, 82], [850, 62],
  [950, 86], [1060, 58], [1160, 80], [1260, 64], [1360, 84], [1440, 70],
]
const FRONT: Point[] = [
  [0, 104], [140, 92], [280, 102], [420, 90], [560, 104], [700, 94], [840, 106], [980, 92], [1120, 104],
  [1260, 94], [1440, 100],
]

/** A filled mountain shape: the outline, then down to the bottom corners. */
const silhouette = (pts: Point[]) => `M${pts.map((p) => p.join(' ')).join(' L')} L1440 120 L0 120 Z`

const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** Snow on the tallest back peaks: a cap following both slopes, with a jagged lower edge. */
const SNOW = BACK.flatMap((p, i) => {
  if (i === 0 || i === BACK.length - 1 || p[1] > 25) return []
  const l = lerp(p, BACK[i - 1], 0.32)
  const r = lerp(p, BACK[i + 1], 0.32)
  const y = (l[1] + r[1]) / 2
  return [`M${l.join(' ')} L${p.join(' ')} L${r.join(' ')} L${r[0] - (r[0] - p[0]) * 0.4} ${y - 3} L${p[0]} ${y + 4} L${l[0] + (p[0] - l[0]) * 0.4} ${y - 2} Z`]
})

interface RidgeProps {
  className?: string
  /** Tailwind text-colour classes for the three layers (filled with currentColor), far to near */
  back?: string
  mid?: string
  front?: string
  snow?: string
}

/** Three layers of Himalaya silhouette. Place it at the bottom (or top) edge of a section. */
export function Ridge({
  className = '', back = 'text-brand-300/[0.13]', mid = 'text-brand-800/70', front = 'text-brand-900', snow = 'text-white/30',
}: RidgeProps) {
  return (
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className={`pointer-events-none ${className}`} aria-hidden>
      <path d={silhouette(BACK)} fill="currentColor" className={back} />
      {SNOW.map((d) => <path key={d} d={d} fill="currentColor" className={snow} />)}
      <path d={silhouette(MID)} fill="currentColor" className={mid} />
      <path d={silhouette(FRONT)} fill="currentColor" className={front} />
    </svg>
  )
}

// Wavy lines like the elevation lines on a survey map. Each line gets its own phase, so
// neighbouring lines bunch up and spread out the way real terrain lines do.
const CONTOURS = Array.from({ length: 11 }, (_, k) => {
  const y0 = 20 + k * 38
  const seg = 6
  let d = `M0 ${y0}`
  for (let s = 1; s <= seg; s++) {
    const x = (s * 1200) / seg
    const amp = 22 * Math.sin(k * 0.9 + s * 1.7)
    d += ` S${(x - 100).toFixed(0)} ${(y0 + amp).toFixed(1)} ${x} ${(y0 + 8 * Math.sin(k * 0.6 + s)).toFixed(1)}`
  }
  return d
})

/** Fills its (positioned) parent with faint contour lines. Colour via a text class, e.g. text-white/10. */
export function Contours({ className = 'text-white/[0.07]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 420" preserveAspectRatio="none" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden>
      {CONTOURS.map((d) => (
        <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  )
}
