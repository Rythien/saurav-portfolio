import type { ChartNote } from './chart'
import { LANES, LOOKAHEAD, PERSPECTIVE_K, VIEW, type Judgement } from './constants'
import { LANE, NIGHT, PIXEL_FONT } from './palette'
import guitaristUrl from '../assets/night/guitarist.png'
import stageUrl from '../assets/night/stage.png'

/** Neon per lane, left → right (palette.ts). (Distinct shapes per lane arrive with the access pass.) */
export const LANE_COLORS = LANE.map((l) => l.base)

/**
 * Playfield geometry in logical pixels: a perspective board, five lanes converging from the hit line
 * (half-width 150) to the far end (y 70, half-width 50). RENDER ONLY. Timing stays linear in track
 * space: dt → z = dt (seconds, as before) → project(z) → screen y and scale. Judgement is time-based
 * in engine.ts and never sees any of this.
 */
export const FIELD = {
  cx: VIEW.w / 2,
  /** The hit line: z = 0. Receptor and gem centres sit on this row. */
  hitY: 236,
  /** Board half-width at the hit line (scale 1). */
  hitHalf: 150,
  /** The board's far end: where a note enters, z = LOOKAHEAD. */
  farY: 70,
} as const
const LANE_W = (FIELD.hitHalf * 2) / LANES // 60 at the hit line
/** The vanishing row (scale 0), derived so z = LOOKAHEAD lands on farY: −13 with k = 0.7. */
const HORIZON_Y = FIELD.hitY - ((FIELD.hitY - FIELD.farY) * (LOOKAHEAD + PERSPECTIVE_K)) / LOOKAHEAD
const DEPTH = FIELD.hitY - HORIZON_Y

/** The one projection: track depth z (seconds) → screen y (continuous) and scale (1 at the hit line). */
export function project(z: number) {
  const p = z / (z + PERSPECTIVE_K)
  return { y: FIELD.hitY - DEPTH * p, s: 1 - p }
}
/** The same projection read by screen row: scale at a row centre. (Board drawing, row by row.) */
const scaleAtRow = (row: number) => (row + 0.5 - HORIZON_Y) / DEPTH

/** Lane centre as a fraction of the view width, at the hit line (HTML overlays aligned to lanes). */
export const laneCenterPct = (lane: number) => ((FIELD.cx + (lane - (LANES - 1) / 2) * LANE_W) / VIEW.w) * 100
/** Lane width at the hit line as a fraction of the view width (touch targets). */
export const laneWidthPct = (LANE_W / VIEW.w) * 100

/**
 * GEM SIZES step in whole pixels: a gem that scaled smoothly would boil on this grid. Seven pre-built
 * ellipses, [w, h]: even widths (so the centre lane centres on the field's axis), odd heights (so the
 * gem centres on its row). Every size scales by the same factor as the lane spread. The last step is
 * the gem at the hit line, and the receptor ring.
 */
const GEM_STEPS: ReadonlyArray<readonly [w: number, h: number]> = [
  [16, 5],
  [20, 7],
  [24, 9],
  [30, 11],
  [36, 13],
  [40, 15],
  [46, 17],
]
const GEM_W = GEM_STEPS[GEM_STEPS.length - 1][0]
/** Below this a gem is noise: never drawn smaller (the far end is clamped, not allowed to vanish). */
const GEM_MIN_W = 4
const stepFor = (s: number) => {
  const target = Math.max(GEM_MIN_W, GEM_W * s)
  let best = 0
  for (let i = 1; i < GEM_STEPS.length; i++) if (Math.abs(GEM_STEPS[i][0] - target) < Math.abs(GEM_STEPS[best][0] - target)) best = i
  return best
}
/** Arrival fade-in: palette steps (never alpha) for the first moments after a note enters the far end. */
const ARRIVE: ReadonlyArray<readonly [age: number, step: 'fade' | 'dim' | 'mid']> = [
  [0.05, 'fade'],
  [0.1, 'dim'],
  [0.15, 'mid'],
]

export type FrameState = {
  notes: ChartNote[]
  results: (Judgement | null)[]
  /** Song time now, seconds (heard, calibration applied). */
  t: number
  /** Song time of each lane's last press. */
  pressedAt: number[]
  /** Large text drawn in the playfield (the pixel face, integer sizes and positions). */
  text?: { count: string | null; judge: { label: string; color: string } | null; scale: number }
  /** The guitarist: 'play' animates from t, 'hold' is frame 0 (reduced motion, not playing); absent: not drawn (below md). */
  guitarist?: 'play' | 'hold'
}

/**
 * THE GUITARIST: a 6×5 sheet of 173×280 cells (src/assets/night/guitarist.png, palette.ts CHARACTER).
 * Every cell shares one bounding box, so the head bob is inside the cell: never re-cropped per frame.
 * Blitted 1:1 at a whole-pixel position, never scaled. Placed right of the board's far end with his legs
 * behind the board and off the bottom of the frame (intended): the board is drawn OVER him, so he can
 * never obscure a gem.
 */
export const GUITARIST = { x: 292, y: 8, w: 173, h: 280, cols: 6, frames: 30, fps: 10 } as const
/** Frame from song time alone: no timer, no state. Floored modulo, so the count-in (t < 0) loops too. */
export const guitaristFrame = (t: number) => {
  const f = Math.floor(t * GUITARIST.fps) % GUITARIST.frames
  return f < 0 ? f + GUITARIST.frames : f
}
let sheet: CanvasImageSource | null = null
let sheetLoad: Promise<void> | null = null
/** Loads the sheet once (NIGHT only: DAY never requests it, check-b1). Never rejects: no sheet, no guitarist. */
export function guitaristReady(): Promise<void> {
  sheetLoad ??= (async () => {
    const img = new Image()
    img.src = guitaristUrl
    try {
      await img.decode()
      sheet ??= img
    } catch {
      /* offline: the board plays without him */
    }
  })()
  return sheetLoad
}
/** Swap the sheet (the draw-order check paints him in a test colour). */
export function setGuitaristSheet(src: CanvasImageSource | null) {
  sheet = src
}
function drawGuitarist(g: CanvasRenderingContext2D, f: number) {
  if (!sheet) return
  const { x, y, w, h, cols } = GUITARIST
  g.drawImage(sheet, (f % cols) * w, Math.floor(f / cols) * h, w, h, x, y, w, h)
}

/**
 * THE STAGE: the 480×270 background (palette.ts BACKGROUND), blitted 1:1 first. Until it has loaded
 * (or if it cannot) the frame is the flat stage black.
 */
let stageImage: CanvasImageSource | null = null
let stageLoad: Promise<void> | null = null
/** Loads the stage once. Never rejects. */
export function stageReady(): Promise<void> {
  stageLoad ??= (async () => {
    const img = new Image()
    img.src = stageUrl
    try {
      await img.decode()
      stageImage ??= img
    } catch {
      /* offline: a flat black stage */
    }
  })()
  return stageLoad
}
/** Swap the stage (the draw-order check paints it in a test colour). */
export function setStageImage(src: CanvasImageSource | null) {
  stageImage = src
}
export function drawStage(g: CanvasRenderingContext2D) {
  if (stageImage) g.drawImage(stageImage, 0, 0)
}

// ── pixel sprites: every shape on the board is built once from palette colours, fully opaque or fully
// clear, and blitted 1:1 at whole-pixel positions. No path fill or arc is ever rasterised by the canvas,
// so no edge is anti-aliased and nothing leaves the palette. Diagonals stair-step, as they should.

type Paint = (x: number, y: number) => string | null
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
function bitmap(w: number, h: number, paint: Paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const m = c.getContext('2d')!
  const img = m.createImageData(w, h)
  const cache = new Map<string, number[]>()
  const data = img.data
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const hex = paint(x, y)
      if (!hex) continue
      let v = cache.get(hex)
      if (!v) cache.set(hex, (v = rgbOf(hex)))
      // written channel by channel: an array per pixel made the board's first build a long task
      const o = (y * w + x) * 4
      data[o] = v[0]
      data[o + 1] = v[1]
      data[o + 2] = v[2]
      data[o + 3] = 255
    }
  m.putImageData(img, 0, 0)
  return c
}

/** Pixel (x, y) of a w×h box is inside the inscribed ellipse with radii shrunk by `inset`. */
const inEllipse = (x: number, y: number, w: number, h: number, inset = 0) => {
  const a = w / 2 - inset
  const b = h / 2 - inset
  const dx = (x + 0.5 - w / 2) / a
  const dy = (y + 0.5 - h / 2) / b
  return dx * dx + dy * dy <= 1
}

/** A gem: a stepped ellipse in `color` with a dark slot across its middle (the old note's stripe). */
function gemShape(w: number, h: number, color: string) {
  const mid = (h - 1) / 2
  const slotRows = h >= 13 ? 1 : h >= 7 ? 0 : -1 // half-height of the slot, in rows; −1 = none
  return bitmap(w, h, (x, y) => {
    if (!inEllipse(x, y, w, h)) return null
    if (Math.abs(y - mid) <= slotRows && inEllipse(x - 2, y, w, h) && inEllipse(x + 2, y, w, h)) return NIGHT.bg
    return color
  })
}
const gems = new Map<string, HTMLCanvasElement>()
function gem(step: number, color: string) {
  const key = `${step}|${color}`
  let c = gems.get(key)
  if (!c) gems.set(key, (c = gemShape(GEM_STEPS[step][0], GEM_STEPS[step][1], color)))
  return c
}

/** Lane boundary columns for a board row: dividers d[0..LANES], each one pixel, mirror-symmetric. */
function dividers(row: number) {
  const s = scaleAtRow(row)
  const d: number[] = []
  for (let i = 0; i <= LANES; i++) {
    const b = Math.round(FIELD.cx + (i - LANES / 2) * LANE_W * s)
    d.push(i < LANES / 2 ? b : b - 1) // left half: the pixel right of the boundary; right half: left of it
  }
  return d
}

type Board = { stage: HTMLCanvasElement; base: HTMLCanvasElement; lines: HTMLCanvasElement; hits: HTMLCanvasElement; flash: { c: HTMLCanvasElement; x: number; y: number }[][] }
let board: Board | null = null
const RECEPTOR_TOP = FIELD.hitY - (GEM_STEPS[GEM_STEPS.length - 1][1] - 1) / 2
const RECEPTOR_BOTTOM = FIELD.hitY + (GEM_STEPS[GEM_STEPS.length - 1][1] - 1) / 2
const laneCx = (lane: number, s: number) => FIELD.cx + (lane - (LANES - 1) / 2) * LANE_W * s

/** Built in steps: each yield is a place warmBoard may let a frame through; drawFrame runs them all at once. */
function* buildBoard(): Generator<void, Board> {
  const rows = new Map<number, number[]>()
  for (let y = FIELD.farY; y < VIEW.h; y++) rows.set(y, dividers(y))
  // stage: the background, the whole frame (1). One solid rectangle, not a per-pixel paint
  const stage = document.createElement('canvas')
  stage.width = VIEW.w
  stage.height = VIEW.h
  const sg = stage.getContext('2d')!
  sg.fillStyle = NIGHT.bg
  sg.fillRect(0, 0, VIEW.w, VIEW.h)
  yield
  // base: the board polygon's lane surface (3), FULLY OPAQUE inside the rails and clear outside, so it
  // paints over the guitarist (2). The rails themselves are opaque in `lines`.
  const base = bitmap(VIEW.w, VIEW.h, (x, y) => {
    const d = rows.get(y)
    return d && x > d[0] && x < d[LANES] ? NIGHT.panel : null
  })
  yield
  // lines: above a lane flash, under the gems: rails, far end, lane dividers (3)
  const lines = bitmap(VIEW.w, VIEW.h, (x, y) => {
    const d = rows.get(y)
    if (!d) return null
    if (x === d[0] || x === d[LANES] || (y === FIELD.farY && x >= d[0] && x <= d[LANES])) return NIGHT.muted
    if (d.includes(x)) return NIGHT.bg
    return null
  })
  yield
  // hits: over the gems: receptor rings and the hit line (5)
  const [rw, rh] = GEM_STEPS[GEM_STEPS.length - 1]
  const hits = bitmap(VIEW.w, VIEW.h, (x, y) => {
    const d = rows.get(y)
    if (!d) return null
    if (x === d[0] || x === d[LANES]) return null // the rails stay `lines`'
    if (y >= RECEPTOR_TOP && y <= RECEPTOR_BOTTOM) {
      for (let i = 0; i < LANES; i++) {
        const left = Math.round(laneCx(i, 1) - rw / 2)
        const lx = x - left
        const ly = y - RECEPTOR_TOP
        if (lx >= 0 && lx < rw && inEllipse(lx, ly, rw, rh) && !inEllipse(lx, ly, rw, rh, 1)) return LANE[i].mid
      }
    }
    if (y === FIELD.hitY && x > d[0] && x < d[LANES]) return NIGHT.ink
    return null
  })
  yield
  // the press flash per lane: the lane's trapezoid from the far end to the receptors, two palette steps
  const flash = Array.from({ length: LANES }, (_, i) => {
    const top = FIELD.farY + 1
    const dTop = rows.get(top)!
    const dBot = rows.get(RECEPTOR_BOTTOM)!
    const x0 = Math.min(dTop[i], dBot[i]) + 1
    const x1 = Math.max(dTop[i + 1], dBot[i + 1])
    return (['glow', 'fade'] as const).map((step) => ({
      c: bitmap(x1 - x0, RECEPTOR_BOTTOM + 1 - top, (x, y) => {
        const d = rows.get(y + top)!
        const X = x + x0
        return X > d[i] && X < d[i + 1] ? LANE[i][step] : null
      }),
      x: x0,
      y: top,
    }))
  })
  return { stage, base, lines, hits, flash }
}
function boardNow(): Board {
  if (board) return board
  const steps = buildBoard()
  for (;;) {
    const r = steps.next()
    if (r.done) return (board = r.value)
  }
}
/** The same build, one step per frame: for the landing preview, which is built while the page is scrolling. */
export async function warmBoard(nextFrame: () => Promise<unknown>) {
  const steps = buildBoard()
  while (!board) {
    await nextFrame()
    const r = steps.next()
    if (r.done) board ??= r.value
  }
}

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
  const [r, gr, b] = rgbOf(color)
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

/** Multiple of 8 at or above px: the face's grid. */
const grid8 = (px: number) => Math.ceil(px / 8) * 8

/** Logical size (×8, ≥ 8) for `cssPx` CSS pixels, given k = dpr / scale. */
export const cssText = (cssPx: number, k: number) => Math.max(8, grid8(cssPx * k))

/** Row the judgement word is centred on: above the hit line, clear of the receptors. */
export const JUDGE_Y = 152

function drawText(g: CanvasRenderingContext2D, str: string, px: number, cy: number, color: string) {
  const sp = textSprite(str, px, color)
  // whole-pixel origin, drawn 1:1 (no scaling, so no resampling)
  g.drawImage(sp, Math.round((VIEW.w - sp.width) / 2), Math.round(cy - px / 2))
}

/**
 * Draws one frame. Everything is positioned from `t`; frame rate never moves a note.
 * DRAW ORDER (the whole idea): 1 background, 2 the guitarist, 3 board polygon and lane lines, 4 gems,
 * 5 hit line and receptors, 6 HUD (canvas text here; DOM HUD above), 7 scanlines (DOM, Play.tsx).
 */
export function drawFrame(g: CanvasRenderingContext2D, s: FrameState) {
  const board = boardNow()
  g.drawImage(board.stage, 0, 0) // 1: black, then the stage art over it
  drawStage(g)
  if (s.guitarist) drawGuitarist(g, s.guitarist === 'play' ? guitaristFrame(s.t) : 0) // 2
  g.drawImage(board.base, 0, 0) // 3

  // the press flash: two palette steps (22%, then 11%), never alpha
  for (let i = 0; i < LANES; i++) {
    const sincePress = s.t - s.pressedAt[i]
    if (sincePress >= 0 && sincePress < 0.09) {
      const f = board.flash[i][sincePress < 0.045 ? 0 : 1]
      g.drawImage(f.c, f.x, f.y)
    }
  }
  g.drawImage(board.lines, 0, 0)

  // notes (only those in view; the chart is sorted by time). Far first, so near gems overlap far ones.
  let last = -1
  for (let i = 0; i < s.notes.length; i++) {
    if (s.notes[i].time - s.t > LOOKAHEAD) break
    last = i
  }
  for (let i = last; i >= 0; i--) {
    const n = s.notes[i]
    const dt = n.time - s.t
    if (dt < -0.25) break
    const r = s.results[i]
    if (r && r !== 'miss') continue // hit notes leave the field
    const z = dt // linear in track space, exactly as before: the projection below is render-only
    const { y, s: sc } = project(z)
    const step = stepFor(sc)
    const [w, h] = GEM_STEPS[step]
    const age = LOOKAHEAD - dt
    const arrive = ARRIVE.find(([a]) => age < a)
    const color = r === 'miss' ? LANE[n.lane].dim : arrive ? LANE[n.lane][arrive[1]] : LANE[n.lane].base
    g.drawImage(gem(step, color), Math.round(laneCx(n.lane, sc) - w / 2), Math.round(y) - (h - 1) / 2) // 4
  }
  g.drawImage(board.hits, 0, 0) // 5

  // large text only (palette.ts: under the scanlines it must stay ≥ 3:1, and large text is what
  // that threshold allows). Each targets a CSS size, 24px (judgement) and 32px (count-in): in
  // logical px that is base × dpr / scale, up to the face's 8px grid. At 3× the judgement is the
  // face at its native 8px; at 1× it is 24.
  if (s.text) {
    const k = s.text.scale
    if (s.text.count) drawText(g, s.text.count, cssText(32, k), 96, NIGHT.ink)
    if (s.text.judge) drawText(g, s.text.judge.label, cssText(24, k), JUDGE_Y, s.text.judge.color)
  }
}

/** The board's outer edge (logical x) on a row: for keeping HUD text off the board. */
export const boardEdgeAt = (row: number) => dividers(row)[0]
/** The board polygon on a row, rails included: [left, right] logical x, or null above the far end. */
export const boardSpanAt = (row: number) => (row >= FIELD.farY && row < VIEW.h ? ([dividers(row)[0], dividers(row)[LANES]] as const) : null)
