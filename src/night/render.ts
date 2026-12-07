import type { ChartNote } from './chart'
import { LANES, LOOKAHEAD, VIEW, type Judgement } from './constants'

/** Neon per lane, left → right. (Distinct shapes per lane arrive with the access pass.) */
export const LANE_COLORS = ['#FF2E88', '#2EE6FF', '#B8FF3B', '#FFB020', '#A066FF'] as const

/** Playfield geometry in logical pixels. */
export const FIELD = {
  laneW: 44,
  x0: (VIEW.w - 44 * LANES) / 2,
  hitY: 232,
  noteW: 36,
  noteH: 8,
} as const
const PX_PER_SEC = (FIELD.hitY + FIELD.noteH) / LOOKAHEAD

/** Lane centre as a fraction of the view width (for HTML overlays aligned to lanes). */
export const laneCenterPct = (lane: number) => ((FIELD.x0 + FIELD.laneW * lane + FIELD.laneW / 2) / VIEW.w) * 100

export type FrameState = {
  notes: ChartNote[]
  results: (Judgement | null)[]
  /** Song time now, seconds (heard, calibration applied). */
  t: number
  /** Song time of each lane's last press. */
  pressedAt: number[]
}

/** Draws one frame. Everything is positioned from `t`; frame rate never moves a note. */
export function drawFrame(g: CanvasRenderingContext2D, s: FrameState) {
  const { laneW, x0, hitY, noteW, noteH } = FIELD
  g.fillStyle = '#050507'
  g.fillRect(0, 0, VIEW.w, VIEW.h)

  // lanes
  for (let i = 0; i < LANES; i++) {
    const x = x0 + laneW * i
    const sincePress = s.t - s.pressedAt[i]
    if (sincePress >= 0 && sincePress < 0.09) {
      g.globalAlpha = 0.22 * (1 - sincePress / 0.09)
      g.fillStyle = LANE_COLORS[i]
      g.fillRect(x, 0, laneW, hitY + noteH)
      g.globalAlpha = 1
    }
    g.fillStyle = '#16161C'
    g.fillRect(x, 0, 1, VIEW.h)
  }
  g.fillRect(x0 + laneW * LANES, 0, 1, VIEW.h)

  // hit line + lane receptors
  g.fillStyle = '#F2F2F7'
  g.fillRect(x0, hitY + noteH / 2, laneW * LANES, 1)
  for (let i = 0; i < LANES; i++) {
    const cx = x0 + laneW * i + (laneW - noteW) / 2
    g.strokeStyle = LANE_COLORS[i]
    g.globalAlpha = 0.55
    g.strokeRect(cx + 0.5, hitY + 0.5, noteW - 1, noteH - 1)
    g.globalAlpha = 1
  }

  // notes (only those in view; the chart is sorted by time)
  for (let i = 0; i < s.notes.length; i++) {
    const n = s.notes[i]
    const dt = n.time - s.t
    if (dt > LOOKAHEAD) break
    const r = s.results[i]
    if (r && r !== 'miss') continue // hit notes leave the field
    if (dt < -0.25) continue
    const y = Math.round(hitY - dt * PX_PER_SEC)
    const x = x0 + laneW * n.lane + (laneW - noteW) / 2
    g.globalAlpha = r === 'miss' ? 0.25 : 1
    g.fillStyle = LANE_COLORS[n.lane]
    g.fillRect(x, y, noteW, noteH)
    g.fillStyle = '#050507'
    g.fillRect(x + 2, y + 3, noteW - 4, 2)
    g.globalAlpha = 1
  }
}
