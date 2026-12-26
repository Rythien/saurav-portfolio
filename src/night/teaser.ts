/**
 * THE TEASER: the landing page's live preview of the game (sections/chapters/NightSet.tsx imports this
 * lazily). The game's own drawFrame on a 480×270 frame: stage, guitarist, board, and a fixed pattern of
 * notes drifting down on a loop. No audio, no input, no engine, no chart, no score.
 */
import type { ChartNote } from './chart'
import { VIEW } from './constants'
import { drawFrame, drawStage, guitaristReady, stageReady, warmBoard } from './render'

/** Seconds; a multiple of the guitarist's 3 s loop, so both wrap together. */
const LOOP = 6
/** One loop: [seconds, lane]. */
const PATTERN: ReadonlyArray<readonly [number, ChartNote['lane']]> = [
  [0.0, 0], [0.5, 2], [1.0, 1], [1.25, 3], [1.75, 4], [2.5, 2], [3.0, 3], [3.5, 1], [3.75, 0], [4.25, 2], [5.0, 4], [5.5, 3],
]
/** Three copies, so notes are on the board across the wrap. */
const NOTES: ChartNote[] = [-LOOP, 0, LOOP].flatMap((d) => PATTERN.map(([time, lane]) => ({ time: time + d, lane, type: 'tap' as const })))
const RESULTS = NOTES.map(() => null)
const PRESSED = [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity]
/** The reduced-motion still: a moment with notes spread down the board. */
const STILL_T = 0.3

/** Logical px that must stay in view from lg: the board and the guitarist (x), down past the receptors (y). */
const KEEP = { w: 452, h: 250 }
/** Below lg: cropped to the fretboard and guitarist. */
const CROP = { x: 90, y: 8, w: 375, h: 242 }

/** Draws into `canvas`, fitted to `box`, while the box is on screen. Returns the stop function. */
export function startTeaser(canvas: HTMLCanvasElement, box: HTMLElement) {
  const frame = document.createElement('canvas')
  frame.width = VIEW.w
  frame.height = VIEW.h
  const fg = frame.getContext('2d')!
  fg.imageSmoothingEnabled = false
  const g = canvas.getContext('2d')!
  const narrow = matchMedia('(max-width: 1023.98px)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  let view: { sx: number; sy: number; sw: number; sh: number } = { sx: 0, sy: 0, sw: VIEW.w, sh: VIEW.h }
  let raf = 0
  let ready = false
  let visible = false
  let dead = false
  let elapsed = 0
  let last = 0

  const draw = () => {
    const t = still.matches ? STILL_T : elapsed % LOOP
    drawFrame(fg, { notes: NOTES, results: RESULTS, t, pressedAt: PRESSED, guitarist: still.matches ? 'hold' : 'play' })
    g.drawImage(frame, view.sx, view.sy, view.sw, view.sh, 0, 0, canvas.width, canvas.height)
  }
  // INTEGER SCALING, as in the game: whole device pixels per logical pixel, placed on whole device pixels
  const fit = () => {
    const dpr = devicePixelRatio || 1
    const bw = box.clientWidth * dpr
    const bh = box.clientHeight * dpr
    const s = Math.max(1, Math.floor(narrow.matches ? bw / CROP.w : Math.min(bw / KEEP.w, bh / KEEP.h)))
    if (narrow.matches) view = { sx: CROP.x, sy: CROP.y, sw: CROP.w, sh: CROP.h }
    else {
      const sw = Math.min(VIEW.w, Math.floor(bw / s))
      view = { sx: Math.floor((VIEW.w - sw) / 2), sy: 0, sw, sh: Math.min(VIEW.h, Math.floor(bh / s)) }
    }
    canvas.width = view.sw * s
    canvas.height = view.sh * s
    g.imageSmoothingEnabled = false // resizing reset the context
    Object.assign(canvas.style, {
      width: `${canvas.width / dpr}px`,
      height: `${canvas.height / dpr}px`,
      left: `${Math.floor((bw - canvas.width) / 2) / dpr}px`,
      top: `${Math.floor((bh - canvas.height) / 2) / dpr}px`,
    })
    if (ready) draw()
  }
  const loop = (now: number) => {
    // song time only runs while the loop does: back on screen it carries on where it stopped
    elapsed += last ? Math.min(0.1, (now - last) / 1000) : 0
    last = now
    draw()
    raf = requestAnimationFrame(loop)
  }
  const sync = () => {
    cancelAnimationFrame(raf)
    raf = 0
    last = 0
    if (!ready) return
    if (visible && !still.matches) raf = requestAnimationFrame(loop)
    else draw()
  }

  const ro = new ResizeObserver(fit)
  ro.observe(box)
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    sync()
  })
  io.observe(box)
  still.addEventListener('change', sync)
  // The preview arrives while the page is scrolling, so its one-off costs are spread over frames: the board in
  // steps, then the stage's first upload, then the guitarist sheet's (the first real draw).
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  ;(async () => {
    await Promise.all([stageReady(), guitaristReady()])
    await warmBoard(nextFrame)
    await nextFrame()
    if (dead) return
    fit()
    drawStage(fg)
    g.drawImage(frame, view.sx, view.sy, view.sw, view.sh, 0, 0, canvas.width, canvas.height)
    await nextFrame()
    if (dead) return
    ready = true
    draw()
    sync()
  })()

  return () => {
    dead = true
    cancelAnimationFrame(raf)
    ro.disconnect()
    io.disconnect()
    still.removeEventListener('change', sync)
  }
}
