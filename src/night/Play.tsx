import { useEffect, useRef, useState } from 'react'
import { audioContext, heardAt, loadTrack, reportedLatency, scheduleClick } from './audio'
import type { ChartNote, SongChart } from './chart'
import { KEY_LABELS, KEYMAPS, LANES, LEAD_IN_BEATS, OUTRO, VIEW, type Judgement } from './constants'
import { Run, type HitEvent } from './engine'
import { LANE_COLORS, drawFrame, laneCenterPct } from './render'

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
const JUDGE_COLOR: Record<Judgement, string> = { perfect: '#B8FF3B', good: '#2EE6FF', ok: '#FFB020', miss: '#FF2E88' }

/** Debug hooks for the automated capture/latency driver: only with ?debug in the URL. */
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')

export default function Play({ song, notes, offset, keymap, onDone, onQuit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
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
    const fit = () => {
      const r = boxRef.current!.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(r.width * dpr)
      canvas.height = Math.round(r.height * dpr)
      g.imageSmoothingEnabled = false
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(boxRef.current!)

    const songTime = (perfMs: number) => heardAt(perfMs) - t0 - offset
    const emit = (ev: HitEvent) => {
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
      setCount(toDownbeat > 0 && n <= LEAD_IN_BEATS ? String(n) : toDownbeat > -beat && toDownbeat <= 0 ? 'GO' : null)

      drawFrame(fg, { notes, results: run.results, t, pressedAt })
      g.drawImage(frame, 0, 0, canvas.width, canvas.height)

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
        const buffer = await loadTrack(song, notes) // fully decoded before any countdown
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
      ro.disconnect()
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

  return (
    <div className="flex h-full w-full items-center justify-center">
      {/* letterboxed 16:9 stage */}
      <div ref={boxRef} className="relative aspect-video w-[min(100vw,calc(100svh*16/9))]">
        <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full [image-rendering:pixelated]" />

        {/* HUD */}
        <div className="pointer-events-none absolute inset-0 font-mono text-white">
          <div className="absolute left-[3%] top-[5%] text-[clamp(14px,1.6vw,22px)] font-medium tabular-nums">
            <div className="label text-white/80">Score</div>
            <div aria-live="off">{hud.score.toLocaleString()}</div>
          </div>
          <div className="absolute right-[3%] top-[5%] text-right text-[clamp(14px,1.6vw,22px)] font-medium tabular-nums">
            <div className="label text-white/80">Combo</div>
            <div>
              {hud.combo}
              {hud.mult > 1 && <span className="ml-2 text-[#B8FF3B]">×{hud.mult}</span>}
            </div>
          </div>
          {last && (
            <div key={last.id} className="absolute inset-x-0 top-[52%] text-center" aria-live="polite">
              <div className="text-[clamp(16px,2.4vw,34px)] font-bold" style={{ color: JUDGE_COLOR[last.judgement] }}>
                {JUDGE_TEXT[last.judgement]}
              </div>
              {last.showOffset && last.delta !== null && (
                <div className="text-[clamp(14px,1.3vw,18px)] text-white/90">{ms(last.delta)}</div>
              )}
            </div>
          )}
          {(count || loading || error) && (
            <div className="absolute inset-x-0 top-[30%] text-center text-[clamp(28px,6vw,80px)] font-bold" aria-live="assertive">
              {error ? <span className="text-[clamp(14px,1.4vw,20px)] text-[#FF2E88]">{error}</span> : loading ? <span className="text-[clamp(14px,1.4vw,20px)]">Decoding track…</span> : count}
            </div>
          )}
        </div>

        {/* lane keys + touch targets: stable DOM hit layers, never the canvas */}
        {Array.from({ length: LANES }, (_, i) => (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            aria-label={`Lane ${i + 1} (${KEY_LABELS[keymap][i]})`}
            onPointerDown={(e) => pressRef.current(i, e.timeStamp)}
            className="absolute bottom-0 top-[60%] w-[9.17%] -translate-x-1/2 touch-none"
            style={{ left: `${laneCenterPct(i)}%` }}
          >
            <span
              className="label absolute bottom-[3%] left-1/2 -translate-x-1/2 whitespace-nowrap"
              style={{ color: LANE_COLORS[i] }}
            >
              {KEY_LABELS[keymap][i]}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
