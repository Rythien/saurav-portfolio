import { useEffect, useRef, useState } from 'react'
import { heardAt, scheduleClick, unlockAudio } from './audio'
import { measure, saveCalibration, type Calibration as Cal } from './calibrationStore'
import { CALIBRATION, KEYMAPS } from './constants'

/** Debug hooks for the automated latency driver: only with ?debug in the URL. */
const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')

type Phase = 'intro' | 'running' | 'result'

/**
 * Mandatory before the first play. Four count-in clicks (higher), then eight beats to
 * tap along to — by ear: nothing on screen pulses with the beat, or players would
 * calibrate to the flash instead of the sound. Each tap is compared on the audio clock
 * with the beat it was nearest to.
 */
export default function Calibration({ onDone, previous }: { onDone: (c: Cal) => void; previous: Cal | null }) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [status, setStatus] = useState('')
  const [tapped, setTapped] = useState<boolean[]>(() => Array(CALIBRATION.beats).fill(false))
  const [result, setResult] = useState<Cal | null>(null)
  const beatsRef = useRef<number[]>([])
  const deltasRef = useRef<(number | null)[]>([])

  const start = async () => {
    const c = await unlockAudio()
    const beat = 60 / CALIBRATION.bpm
    const t = c.currentTime + 0.5
    for (let k = 0; k < CALIBRATION.countIn; k++) scheduleClick(t + k * beat, true)
    beatsRef.current = Array.from({ length: CALIBRATION.beats }, (_, k) => t + (CALIBRATION.countIn + k) * beat)
    beatsRef.current.forEach((b) => scheduleClick(b))
    if (DEBUG)
      Object.assign(window, {
        __calib: {
          beats: beatsRef.current,
          // performance-clock time at which audio-clock time T is heard
          perfFor: (T: number) => {
            const ts = c.getOutputTimestamp()
            return (ts.performanceTime ?? 0) + (T - (ts.contextTime ?? 0)) * 1000
          },
          result: null as unknown,
        },
      })
    deltasRef.current = Array(CALIBRATION.beats).fill(null)
    setTapped(Array(CALIBRATION.beats).fill(false))
    setResult(null)
    setPhase('running')
  }

  // taps: keys or the pad, timestamped by the event, compared on the audio clock
  useEffect(() => {
    if (phase !== 'running') return
    const lanes: readonly string[] = [...KEYMAPS.default, ...KEYMAPS.alt, 'Enter']
    const tap = (timeStamp: number) => {
      const h = heardAt(timeStamp)
      const beats = beatsRef.current
      let k = 0
      for (let i = 1; i < beats.length; i++) if (Math.abs(h - beats[i]) < Math.abs(h - beats[k])) k = i
      const d = h - beats[k]
      if (Math.abs(d) > CALIBRATION.maxDelta) return
      const prev = deltasRef.current[k]
      if (prev === null || Math.abs(d) < Math.abs(prev)) deltasRef.current[k] = d
      setTapped((ts) => ts.map((v, i) => v || i === k))
    }
    const onKey = (e: KeyboardEvent) => {
      if (!lanes.includes(e.code) || e.repeat) return
      e.preventDefault()
      tap(e.timeStamp)
    }
    const onPad = (e: Event) => tap(e.timeStamp)
    const pad = document.getElementById('calibration-pad')
    window.addEventListener('keydown', onKey)
    pad?.addEventListener('pointerdown', onPad)

    // status text + finish, read off the audio clock (the frame loop only repaints)
    let raf = 0
    const tick = () => {
      const h = heardAt(performance.now())
      const beats = beatsRef.current
      const beat = 60 / CALIBRATION.bpm
      const first = beats[0] - CALIBRATION.countIn * beat
      if (h < beats[0] - beat / 2) {
        const n = Math.floor((h - first) / beat) + 1
        setStatus(n >= 1 ? `Count-in ${Math.min(n, CALIBRATION.countIn)} of ${CALIBRATION.countIn}` : 'Listen…')
      } else if (h < beats[beats.length - 1] + beat) {
        setStatus('Tap on every beat')
      } else {
        const ds = deltasRef.current.filter((d): d is number => d !== null)
        const m = measure(ds)
        if (DEBUG) Object.assign((window as unknown as { __calib: object }).__calib, { result: m, deltas: ds })
        setResult(m)
        setStatus(m ? '' : `Only ${ds.length} taps landed near a beat. Try again.`)
        setPhase('result')
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
      pad?.removeEventListener('pointerdown', onPad)
    }
  }, [phase])

  const ms = (s: number) => `${s >= 0 ? '+' : '−'}${Math.abs(Math.round(s * 1000))} ms`
  const shaky = result && result.spread > CALIBRATION.maxSpread

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-8 px-4 text-center">
      <p className="text-px-16-loose uppercase text-night-cyan">Calibration · required before your first set</p>
      <h1 className="text-px-24 uppercase text-night-ink">Tap to the beat</h1>
      <p className="text-px-16-loose text-night-soft">
        You’ll hear four high clicks, then eight beats. Tap <span className="uppercase text-night-ink">Space</span> (or any lane
        key, or the pad) on each of the eight. Listen, don’t watch: the screen won’t flash on the beat.
      </p>

      <button
        id="calibration-pad"
        type="button"
        disabled={phase !== 'running'}
        aria-label="Tap pad"
        className="group relative grid h-40 w-full place-items-center rounded-3xl border-2 border-night-muted bg-night-panel"
      >
        <span className="visual text-px-16 uppercase text-night-ink group-disabled:text-night-muted">{phase === 'running' ? status : 'Tap pad'}</span>
        <span aria-hidden className="hit" />
      </button>

      <ol aria-label="Beats tapped" className="flex gap-2">
        {tapped.map((t, i) => (
          <li key={i} className={`h-4 w-4 rounded-full ${t ? 'bg-night-lime' : 'border-2 border-night-muted'}`}>
            <span className="sr-only">{`Beat ${i + 1}: ${t ? 'tapped' : 'not tapped'}`}</span>
          </li>
        ))}
      </ol>

      <div aria-live="polite" className="min-h-[3rem]">
        {phase === 'result' && result && (
          <p className="text-px-16-loose text-night-ink">
            Your offset: <span className="text-night-lime">{ms(result.offset)}</span> · spread ±
            {Math.round(result.spread * 1000)} ms from {result.taps} taps
            {shaky && <span className="block text-night-amber">Those taps were uneven. Another go will be more accurate.</span>}
          </p>
        )}
        {phase === 'result' && !result && <p className="text-px-16-loose text-night-amber">{status}</p>}
      </div>

      <div className="flex flex-wrap justify-center gap-4">
        {phase !== 'running' && (
          <button type="button" onClick={start} className="relative rounded-full border-2 border-night-muted px-6 py-4 text-px-16 uppercase text-night-ink">
            <span className="visual">{phase === 'intro' ? 'Start calibration' : 'Try again'}</span>
            <span aria-hidden className="hit" />
          </button>
        )}
        {phase === 'result' && result && (
          <button
            type="button"
            data-testid="calibration-save"
            onClick={() => {
              saveCalibration(result)
              onDone(result)
            }}
            className="relative rounded-full bg-night-lime px-6 py-4 text-px-16 uppercase text-night-bg"
          >
            <span className="visual">Save and play</span>
            <span aria-hidden className="hit" />
          </button>
        )}
        {phase === 'intro' && previous && (
          <button type="button" onClick={() => onDone(previous)} className="relative rounded-full px-6 py-4 text-px-16 uppercase text-night-ink underline">
            <span className="visual">Keep {ms(previous.offset)}</span>
            <span aria-hidden className="hit" />
          </button>
        )}
      </div>
    </div>
  )
}
