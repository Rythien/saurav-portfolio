import type { ChartNote, SongChart } from './chart'

/**
 * AUDIO + CLOCK
 *
 * Every time in the game is on the AudioContext clock. Never rAF frame counts, never
 * Date.now, never setTimeout.
 *
 * Input events carry `event.timeStamp` (the performance clock). heardAt() converts it to
 * the audio clock as HEARD, using AudioContext.getOutputTimestamp(): a pair of readings
 * {contextTime, performanceTime} for the sample currently leaving the speakers. A note
 * scheduled at context time T is heard when the output reaches T, so a tap compared
 * against T is compared against what the player actually heard — the browser's reported
 * output latency is accounted for, and calibration measures whatever is left.
 */

let ctx: AudioContext | null = null

export function audioContext() {
  if (!ctx) ctx = new AudioContext({ latencyHint: 'interactive' })
  return ctx
}

/** Must be called from a user gesture (click / key) before anything plays. */
export async function unlockAudio() {
  const c = audioContext()
  if (c.state !== 'running') await c.resume()
  return c
}

/** Audio-clock time (seconds) that was audible at performance-clock time `perfMs`. */
export function heardAt(perfMs: number): number {
  const c = audioContext()
  const ts = c.getOutputTimestamp?.()
  if (ts && ts.performanceTime && ts.contextTime && ts.contextTime > 0) {
    return ts.contextTime + (perfMs - ts.performanceTime) / 1000
  }
  // Fallback: scheduling clock minus the latency the browser reports.
  return c.currentTime - (c.outputLatency || 0) - (c.baseLatency || 0) + (perfMs - performance.now()) / 1000
}

/** What the browser reports about output latency, for the latency report. */
export function reportedLatency() {
  const c = audioContext()
  return { baseLatency: c.baseLatency ?? null, outputLatency: c.outputLatency ?? null, sampleRate: c.sampleRate }
}

/** A short click on the audio clock (count-ins, calibration metronome). */
export function scheduleClick(at: number, accent = false, dest?: AudioNode) {
  const c = audioContext()
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'square'
  osc.frequency.value = accent ? 1760 : 1320
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.22, at + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
  osc.connect(gain).connect(dest ?? c.destination)
  osc.start(at)
  osc.stop(at + 0.06)
  return osc
}

/**
 * Loads a song as a fully decoded AudioBuffer (decode completes before any countdown).
 *  - a recording: fetch .ogg (if this browser plays Ogg) else .m4a, then decodeAudioData
 *  - a placeholder: synthesised offline from the song's own chart
 * The engine only ever sees an AudioBuffer, so swapping a placeholder for a recording
 * changes the JSON, not the code.
 */
/** Decoded tracks by song id: the title screen starts decoding, Play reuses the result. */
const decoded = new Map<string, Promise<AudioBuffer>>()

export function loadTrack(song: SongChart, notes: ChartNote[]): Promise<AudioBuffer> {
  let p = decoded.get(song.id)
  if (!p) {
    p = decodeTrack(song, notes)
    p.catch(() => decoded.delete(song.id)) // a failed load can be retried
    decoded.set(song.id, p)
  }
  return p
}

async function decodeTrack(song: SongChart, notes: ChartNote[]): Promise<AudioBuffer> {
  if (song.audio) {
    const probe = document.createElement('audio')
    const ogg = song.audio.ogg && probe.canPlayType('audio/ogg; codecs="vorbis"') ? song.audio.ogg : null
    const url = ogg ?? song.audio.m4a ?? song.audio.ogg
    if (!url) throw new Error(`song "${song.id}": no playable audio file`)
    const res = await fetch(url)
    if (!res.ok) throw new Error(`song "${song.id}": ${url} → HTTP ${res.status}`)
    return audioContext().decodeAudioData(await res.arrayBuffer())
  }
  if (song.placeholder?.kind === 'synth') return synthPlaceholder(song, notes)
  throw new Error(`song "${song.id}": no audio and no placeholder`)
}

/* ───────────────────────── placeholder synth ─────────────────────────
 * Deliberately generic and obviously synthetic: a click-track kit on the grid and a
 * plucked square tone per chart note, pitched by lane on a plain pentatonic scale.
 * It is a timing stand-in, not music, and resembles no existing song.
 */
const LANE_HZ = [164.81, 196.0, 220.0, 246.94, 293.66] // E3 G3 A3 B3 D4

async function synthPlaceholder(song: SongChart, notes: ChartNote[]): Promise<AudioBuffer> {
  const sr = 44100
  const off = new OfflineAudioContext(2, Math.ceil(sr * song.length), sr)
  const out = off.createGain()
  out.gain.value = 0.8
  out.connect(off.destination)

  const noise = off.createBuffer(1, sr, sr)
  const nd = noise.getChannelData(0)
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1

  const beat = 60 / song.bpm
  const firstBeat = song.offset
  for (let t = firstBeat, i = 0; t < song.length - 0.2; t += beat / 2, i++) {
    const onBeat = i % 2 === 0
    // hat on every eighth
    const hat = off.createBufferSource()
    hat.buffer = noise
    const hp = off.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 7000
    const hg = off.createGain()
    hg.gain.setValueAtTime(onBeat ? 0.12 : 0.07, t)
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.04)
    hat.connect(hp).connect(hg).connect(out)
    hat.start(t)
    hat.stop(t + 0.05)
    if (!onBeat) continue
    const beatIndex = i / 2
    if (beatIndex % 2 === 0) {
      // kick on 1 and 3
      const k = off.createOscillator()
      const kg = off.createGain()
      k.frequency.setValueAtTime(140, t)
      k.frequency.exponentialRampToValueAtTime(45, t + 0.12)
      kg.gain.setValueAtTime(0.9, t)
      kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      k.connect(kg).connect(out)
      k.start(t)
      k.stop(t + 0.2)
    } else {
      // noise snare on 2 and 4
      const s = off.createBufferSource()
      s.buffer = noise
      const bp = off.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1800
      const sg = off.createGain()
      sg.gain.setValueAtTime(0.35, t)
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
      s.connect(bp).connect(sg).connect(out)
      s.start(t)
      s.stop(t + 0.14)
    }
  }

  // one pluck per chart note, so audio and chart agree by construction
  for (const n of notes) {
    const t = n.time
    const o = off.createOscillator()
    o.type = 'square'
    o.frequency.value = LANE_HZ[n.lane]
    const lp = off.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(3200, t)
    lp.frequency.exponentialRampToValueAtTime(400, t + 0.25)
    const g = off.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    o.connect(lp).connect(g).connect(out)
    o.start(t)
    o.stop(t + 0.32)
  }

  return off.startRendering()
}
