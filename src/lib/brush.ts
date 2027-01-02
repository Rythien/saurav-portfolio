/**
 * A hand-drawn brush loop around a w × h box, in the manner of the zoom badge's rings (assets/chapters/badge-02.svg):
 * tapered FILLED strands that overrun their own start, not an even line. Each strand comes with its centreline,
 * which the caller strokes inside a mask (stroke-dashoffset) to draw it. Fixed wobble: the same loop every time.
 */
type Strand = { start: number; turn: number; grow: number; width: number; phase: number }

/** Two strands, as the badge: a full-bodied one, and a thinner one just outside it, started elsewhere. */
export const STRANDS: Strand[] = [
  { start: -2.35, turn: 6.75, grow: 0, width: 0.085, phase: 0.4 },
  { start: -2.05, turn: 5.5, grow: 0.11, width: 0.045, phase: 2.1 },
]

const STEPS = 90

export function brushLoop(w: number, h: number, s: Strand) {
  const mid: [number, number][] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    const a = s.start + s.turn * t
    // a superellipse hugs a word better than an ellipse; the radius drifts outward, so the end clears the start
    const pow = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.72)
    const r = 1 + s.grow + 0.07 * (t - 0.5) + 0.018 * Math.sin(3 * a + s.phase)
    mid.push([w / 2 + (w / 2) * (1 + (r - 1) * (h / w)) * pow(Math.cos(a)), h / 2 + (h / 2) * r * pow(Math.sin(a))])
  }
  const left: string[] = []
  const right: string[] = []
  mid.forEach(([x, y], i) => {
    const [x0, y0] = mid[Math.max(0, i - 1)]
    const [x1, y1] = mid[Math.min(STEPS, i + 1)]
    const len = Math.hypot(x1 - x0, y1 - y0) || 1
    const t = i / STEPS
    // lands quickly, swells, lifts off slowly; the edge is slightly uneven, as bristles leave it
    const body = Math.min(1, t / 0.08) * Math.min(1, (1 - t) / 0.3)
    const half = (h * s.width * (0.12 + 0.88 * body) * (1 + 0.16 * Math.sin(t * 23 + s.phase) + 0.07 * Math.sin(t * 61))) / 2
    const nx = (-(y1 - y0) / len) * half
    const ny = ((x1 - x0) / len) * half
    left.push(`${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}`)
    right.unshift(`${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)}`)
  })
  return {
    shape: `M${[...left, ...right].join('L')}Z`,
    centre: `M${mid.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`,
    /** Wide enough to uncover the strand at its fullest. */
    reveal: h * s.width * 1.6,
  }
}
