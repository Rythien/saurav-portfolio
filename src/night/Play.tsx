import { useEffect, useRef, useState } from 'react'
import { audioContext, heardAt, loadTrack, reportedLatency, scheduleClick } from './audio'
import type { ChartNote, SongChart } from './chart'
import { KEY_LABELS, KEYMAPS, LANES, LEAD_IN_BEATS, OUTRO, VIEW, type Judgement } from './constants'
import { Run, type HitEvent } from './engine'
import { pixelFontReady } from './font'
import { AMBER, CYAN, LIME, PINK } from './palette'
import { FIELD, JUDGE_Y, LANE_COLORS, cssText, drawFrame, guitaristReady, laneCenterPct, laneWidthPct, stageReady } from './render'

export type RunResult = {
  score: number
  accuracy: number
  maxCombo: number
  counts: Record<Judgement, number>
  meanDelta: number | null
  notes: number
}

type Props = {
  song: SongChart
  notes: ChartNote[]
  /** Calibration offset, seconds; subtracted from song time for input and visuals. */
  offset: number
  keymap: keyof typeof KEYMAPS
  onDone: (r: RunResult) => void
  onQuit: () => void
}

const JUDGE_TEXT: Record<Judgement, string> = { perfect: 'PERFECT', good: 'GOOD', ok: 'OK', miss: 'MISS' }
const JUDGE_COLOR: Record<Judgement, string> = { perfect: LIME, good: CYAN, ok: AMBER, miss: PINK }

/**
 * INTEGER SCALING. The 480×270 frame is drawn at a whole number of DEVICE pixels per logical pixel,
 * the largest that fits; the remainder is letterboxed in the stage colour. The stage is placed on
 * whole device pixels too, or the browser would resample it. Below 480 device px wide (a 390 CSS px
 * window at DPR 1) the scale stays 1 and the stage is centred and cropped at the sides: the lanes
 * (220 logical px, centred) stay whole, only empty field is cut.
 */
type Fit = { s: number; dpr: number; w: number; h: number; left: number; top: number; visL: number; visW: number }
export function fitStage(vw: number, vh: number, dpr: number): Fit {
  const s = Math.max(1, Math.floor(Math.min((vw * dpr) / VIEW.w, (vh * dpr) / VIEW.h)))
  const w = (VIEW.w * s) / dpr
  const h = (VIEW.h * s) / dpr
  const left = Math.floor((vw * dpr - VIEW.w * s) / 2) / dpr
  const top = Math.max(0, Math.floor((vh * dpr - VIEW.h * s) / 2) / dpr)
  return { s, dpr, w, h, left, top, visL: Math.max(0, left), visW: Math.min(w, vw) }
}

/** Debug hooks for the automated capture/latency driver: only with ?debug in the URL. */
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')

export default function Play({ song, notes, offset, keymap, onDone, onQuit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [fit, setFit] = useState<Fit>(() => fitStage(innerWidth, innerHeight, devicePixelRatio || 1))
  const fitRef = useRef(fit)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [count, setCount] = useState<string | null>(null)
  const [hud, setHud] = useState({ score: 0, combo: 0, mult: 1 })
  const [last, setLast] = useState<(HitEvent & { id: number }) | null>(null)
  const pressRef = useRef<(lane: number, timeStamp: number) => void>(() => {})

  useEffect(() => {
    let cancelled = false
    let raf = 0
    let source: AudioBufferSourceNode | null = null
    const clicks: OscillatorNode[] = []
    const run = new Run(notes)
    const pressedAt = Array(LANES).fill(-Infinity)
    let t0 = 0
    let evId = 0

    // offscreen logical frame → nearest-neighbour upscale onto the visible canvas
    const frame = document.createElement('canvas')
    frame.width = VIEW.w
    frame.height = VIEW.h
    const fg = frame.getContext('2d')!
    const canvas = canvasRef.current!
    const g = canvas.getContext('2d')!
    fg.imageSmoothingEnabled = false
    const refit = () => {
      const f = fitStage(innerWidth, innerHeight, devicePixelRatio || 1)
      fitRef.current = f
      canvas.width = VIEW.w * f.s
      canvas.height = VIEW.h * f.s
      g.imageSmoothingEnabled = false
      setFit(f)
    }
    refit()
    window.addEventListener('resize', refit)
    let judge: { label: string; color: string } | null = null
    // the guitarist: hidden below md (as the DAY spine is), frame 0 under reduced motion. Read live, per frame.
    const wide = matchMedia('(min-width: 768px)')
    const still = matchMedia('(prefers-reduced-motion: reduce)')

    const songTime = (perfMs: number) => heardAt(perfMs) - t0 - offset
    const emit = (ev: HitEvent) => {
      judge = { label: JUDGE_TEXT[ev.judgement], color: JUDGE_COLOR[ev.judgement] }
      setLast({ ...ev, id: ++evId })
      setHud({ score: run.score, combo: run.combo, mult: run.multiplier })
    }

    pressRef.current = (lane, timeStamp) => {
      if (!t0) return
      const t = songTime(timeStamp)
      pressedAt[lane] = t
      const ev = run.hit(lane, t)
      if (DEBUG) (window as unknown as { __nightLog: unknown[] }).__nightLog.push({ lane, timeStamp, handledAt: performance.now(), t, ev })
      if (ev) emit(ev)
    }

    const lastNote = notes[notes.length - 1].time
    const loop = () => {
      const t = songTime(performance.now())
      run.update(t).forEach(emit)
      // count-in, read off the audio clock
      const beat = 60 / song.bpm
      const toDownbeat = song.offset - t
      const n = Math.ceil(toDownbeat / beat)
      const cnt = toDownbeat > 0 && n <= LEAD_IN_BEATS ? String(n) : toDownbeat > -beat && toDownbeat <= 0 ? 'GO' : null
      setCount(cnt)

      const f = fitRef.current
      const guitarist = wide.matches ? (still.matches ? 'hold' : 'play') : undefined
      drawFrame(fg, { notes, results: run.results, t, pressedAt, text: { count: cnt, judge, scale: f.dpr / f.s }, guitarist })
      g.drawImage(frame, 0, 0, canvas.width, canvas.height) // whole-number scale, smoothing off

      if (t > lastNote + OUTRO && run.done) {
        onDone({
          score: run.score,
          accuracy: run.accuracy,
          maxCombo: run.maxCombo,
          counts: { ...run.counts },
          meanDelta: run.deltas.length ? run.deltas.reduce((a, b) => a + b, 0) / run.deltas.length : null,
          notes: notes.length,
        })
        return
      }
      raf = requestAnimationFrame(loop)
    }

    ;(async () => {
      try {
        // fully decoded before any countdown; the face, the stage and the guitarist sheet loaded before the first canvas draw
        const [buffer] = await Promise.all([loadTrack(song, notes), pixelFontReady(), guitaristReady(), stageReady()])
        if (cancelled) return
        const c = audioContext()
        const beat = 60 / song.bpm
        // the track's first downbeat lands LEAD_IN_BEATS after a short gap; clicks count it in
        const downbeat = c.currentTime + 0.4 + LEAD_IN_BEATS * beat
        t0 = downbeat - song.offset
        for (let k = LEAD_IN_BEATS; k >= 1; k--) clicks.push(scheduleClick(downbeat - k * beat, k === LEAD_IN_BEATS))
        source = c.createBufferSource()
        source.buffer = buffer
        source.connect(c.destination)
        source.start(Math.max(t0, c.currentTime))
        if (DEBUG) {
          Object.assign(window, {
            __nightLog: [],
            __night: {
              t0,
              offset,
              notes,
              latency: reportedLatency(),
              // performance-clock time at which a press would land exactly on song time s
              perfFor: (s: number) => {
                const ts = c.getOutputTimestamp()
                return (ts.performanceTime ?? 0) + (s + t0 + offset - (ts.contextTime ?? 0)) * 1000
              },
            },
          })
        }
        setLoading(false)
        raf = requestAnimationFrame(loop)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    })()

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        onQuit()
        return
      }
      const lane = (KEYMAPS[keymap] as readonly string[]).indexOf(e.code)
      if (lane < 0) return
      e.preventDefault()
      if (!e.repeat) pressRef.current(lane, e.timeStamp)
    }
    window.addEventListener('keydown', onKey)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', refit)
      window.removeEventListener('keydown', onKey)
      try {
        source?.stop()
      } catch {
        /* not started */
      }
      clicks.forEach((o) => {
        try {
          o.stop()
        } catch {
          /* already stopped */
        }
      })
    }
  }, [song, notes, offset, keymap, onDone, onQuit])

  const ms = (s: number) => `${s < 0 ? '−' : '+'}${Math.abs(Math.round(s * 1000))} ms ${s < 0 ? 'early' : 'late'}`

  const px = (logical: number) => (logical * fit.s) / fit.dpr // logical playfield px → CSS px
  // below the always-visible Skip button (Night.tsx: fixed at 16px, ~44px tall) on short letterboxes
  // Score / Combo: above the stage when the letterbox has room for them under the Skip button
  // (390: the stage is cropped and the lanes fill it); otherwise inside, below the button.
  const hudTop = fit.top >= 184 ? -72 : Math.max(16, 80 - fit.top)
  const judgePx = cssText(24, fit.dpr / fit.s)
  // lane labels: two rows (SPACE is wider than a lane at small scales) under the hit line when
  // the logical px there hold them (≥ 72 CSS px), otherwise just under the stage
  const receptorBottom = FIELD.hitY + 8 // the receptor ring is 17 rows, centred on the hit line
  const labelsInside = px(VIEW.h - receptorBottom - 1) >= 72

  return (
    <div className="absolute inset-0 overflow-hidden bg-night-bg font-pixel">
      {/* the stage: whole device pixels, integer scale, letterboxed in the stage colour */}
      <div className="absolute" style={{ left: fit.left, top: fit.top, width: fit.w, height: fit.h }}>
        <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full [image-rendering:pixelated]" />
        {/* CRT: static scanlines over the playfield only, under every piece of DOM text (palette.ts) */}
        <div aria-hidden className="crt-scanlines pointer-events-none absolute inset-0" />

        {/* lane keys + touch targets: stable DOM hit layers, never the canvas. Labels alternate two
            rows so SPACE never overlaps F or J on a narrow stage */}
        {Array.from({ length: LANES }, (_, i) => (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            aria-label={`Lane ${i + 1} (${KEY_LABELS[keymap][i]})`}
            onPointerDown={(e) => pressRef.current(i, e.timeStamp)}
            className="absolute bottom-0 top-[60%] -translate-x-1/2 touch-none"
            style={{ left: `${laneCenterPct(i)}%`, width: `${laneWidthPct}%` }}
          >
            <span
              className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-px-16 uppercase ${labelsInside ? (i % 2 ? 'bottom-12' : 'bottom-4') : i % 2 ? 'top-[calc(100%+3rem)]' : 'top-[calc(100%+1rem)]'}`}
              style={{ color: LANE_COLORS[i] }}
            >
              {KEY_LABELS[keymap][i]}
            </span>
          </button>
        ))}
      </div>

      {/* HUD: DOM text in the pixel face, inside the VISIBLE part of the stage (it may be cropped) */}
      <div className="pointer-events-none absolute text-night-ink" style={{ left: fit.visL, top: fit.top, width: fit.visW, height: fit.h }}>
        <div className="absolute left-4 bg-night-bg px-2 py-1" style={{ top: hudTop }}>
          <div className="text-px-16 uppercase text-night-soft">Score</div>
          <div className="text-px-24 tabular-nums">{hud.score.toLocaleString()}</div>
        </div>
        <div className="absolute right-4 bg-night-bg px-2 py-1 text-right" style={{ top: hudTop }}>
          <div className="text-px-16 uppercase text-night-soft">Combo</div>
          <div className="text-px-24 tabular-nums">
            {hud.combo}
            {hud.mult > 1 && <span className="ml-2 text-night-lime">×{hud.mult}</span>}
          </div>
        </div>
        {/* the judgement word is drawn in the canvas; its ms offset sits under it, in the DOM */}
        {last?.showOffset && last.delta !== null && (
          <div key={last.id} className="absolute inset-x-0 text-center text-px-16 uppercase text-night-ink" style={{ top: px(JUDGE_Y) + judgePx / 2 * (fit.s / fit.dpr) + 8 }}>
            {ms(last.delta)}
          </div>
        )}
        {(loading || error) && (
          <div className="absolute inset-x-4 top-[30%] text-center text-px-16 uppercase">
            {error ? <span className="text-night-pink">{error}</span> : 'Decoding track…'}
          </div>
        )}
      </div>

      {/* what the canvas draws, for screen readers */}
      <div className="sr-only" aria-live="polite">
        {last ? `${JUDGE_TEXT[last.judgement]}${last.showOffset && last.delta !== null ? ', ' + ms(last.delta) : ''}` : ''}
      </div>
      <div className="sr-only" aria-live="assertive">
        {count}
      </div>
    </div>
  )
}
