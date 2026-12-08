import type { ChartNote } from './chart'
import { LANES, LOOKAHEAD, VIEW, type Judgement } from './constants'
import { LANE, NIGHT, PIXEL_FONT } from './palette'

/** Neon per lane, left → right (palette.ts). (Distinct shapes per lane arrive with the access pass.) */
export const LANE_COLORS = LANE.map((l) => l.base)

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
  /** Large text drawn in the playfield (the pixel face, integer sizes and positions). */
  text?: { count: string | null; judge: { label: string; color: string } | null; scale: number }
}

/** Multiple of 8 at or above px: the face's grid. */
const grid8 = (px: number) => Math.ceil(px / 8) * 8

/** Logical size (×8, ≥ 8) for `cssPx` CSS pixels, given k = dpr / scale. */
export const cssText = (cssPx: number, k: number) => Math.max(8, grid8(cssPx * k))

/**
 * Canvas text as PALETTE pixels. fillText anti-aliases glyph edges even at whole sizes and positions
 * (measured: ~0.5% of the playfield came out lime- and pink-tinted, colours no display of this kind
 * could make). So each string is set once into a sprite, every pixel snapped to fully `color` or
 * fully clear (coverage ≥ 50%), and blitted unscaled at a whole-pixel position. Cached: the set of
 * strings is tiny (3, 2, 1, GO and four judgements, per size and colour).
 */
const sprites = new Map<string, HTMLCanvasElement>()
function textSprite(str: string, px: number, color: string) {
  const key = `${px}|${color}|${str}`
  let c = sprites.get(key)
  if (c) return c
  c = document.createElement('canvas')
  const m = c.getContext('2d', { willReadFrequently: true })!
  m.font = `${px}px ${PIXEL_FONT}`
  c.width = Math.max(1, Math.ceil(m.measureText(str).width))
  c.height = Math.ceil(px * 1.25)
  m.font = `${px}px ${PIXEL_FONT}` // resizing reset the context
  m.textBaseline = 'alphabetic'
  m.fillStyle = '#FFFFFF'
  m.fillText(str, 0, px)
  const img = m.getImageData(0, 0, c.width, c.height)
  const d = img.data
  const [r, gr, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
  for (let i = 0; i < d.length; i += 4) {
    const on = d[i + 3] >= 128
    d[i] = r
    d[i + 1] = gr
    d[i + 2] = b
    d[i + 3] = on ? 255 : 0
  }
  m.putImageData(img, 0, 0)
  sprites.set(key, c)
  return c
}

function drawText(g: CanvasRenderingContext2D, str: string, px: number, cy: number, color: string) {
  const sp = textSprite(str, px, color)
  // whole-pixel origin, drawn 1:1 (no scaling, so no resampling)
  g.drawImage(sp, Math.round((VIEW.w - sp.width) / 2), Math.round(cy - px / 2))
}

/** Draws one frame. Everything is positioned from `t`; frame rate never moves a note. */
export function drawFrame(g: CanvasRenderingContext2D, s: FrameState) {
  const { laneW, x0, hitY, noteW, noteH } = FIELD
  g.fillStyle = NIGHT.bg
  g.fillRect(0, 0, VIEW.w, VIEW.h)

  // lanes
  for (let i = 0; i < LANES; i++) {
    const x = x0 + laneW * i
    const sincePress = s.t - s.pressedAt[i]
    // the press flash: two palette steps (22%, then 11%), never alpha
    if (sincePress >= 0 && sincePress < 0.09) {
      g.fillStyle = sincePress < 0.045 ? LANE[i].glow : LANE[i].fade
      g.fillRect(x, 0, laneW, hitY + noteH)
    }
    g.fillStyle = NIGHT.line
    g.fillRect(x, 0, 1, VIEW.h)
  }
  g.fillRect(x0 + laneW * LANES, 0, 1, VIEW.h)

  // hit line + lane receptors
  g.fillStyle = NIGHT.ink
  g.fillRect(x0, hitY + noteH / 2, laneW * LANES, 1)
  for (let i = 0; i < LANES; i++) {
    const cx = x0 + laneW * i + (laneW - noteW) / 2
    // a 1px outline as four fills: whole pixels, so no anti-aliased (off-palette) edge
    g.fillStyle = LANE[i].mid
    g.fillRect(cx, hitY, noteW, 1)
    g.fillRect(cx, hitY + noteH - 1, noteW, 1)
    g.fillRect(cx, hitY, 1, noteH)
    g.fillRect(cx + noteW - 1, hitY, 1, noteH)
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
    g.fillStyle = r === 'miss' ? LANE[n.lane].dim : LANE[n.lane].base
    g.fillRect(x, y, noteW, noteH)
    g.fillStyle = NIGHT.bg
    g.fillRect(x + 2, y + 3, noteW - 4, 2)
  }

  // large text only (palette.ts: under the scanlines it must stay ≥ 3:1, and large text is what
  // that threshold allows). Each targets a CSS size, 24px (judgement) and 32px (count-in): in
  // logical px that is base × dpr / scale, up to the face's 8px grid. At 3× the judgement is the
  // face at its native 8px; at 1× it is 24.
  if (s.text) {
    const k = s.text.scale
    if (s.text.count) drawText(g, s.text.count, cssText(32, k), 96, NIGHT.ink)
    if (s.text.judge) drawText(g, s.text.judge.label, cssText(24, k), 152, s.text.judge.color)
  }
}
