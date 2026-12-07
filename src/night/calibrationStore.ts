import { CALIBRATION } from './constants'

export type Calibration = {
  /** Seconds the player's taps land after the heard beat (negative = early). Subtracted from every input. */
  offset: number
  /** Median absolute deviation of the taps, seconds. */
  spread: number
  taps: number
  at: string
}

export function loadCalibration(): Calibration | null {
  try {
    const raw = localStorage.getItem(CALIBRATION.storageKey)
    if (!raw) return null
    const c = JSON.parse(raw) as Calibration
    return Number.isFinite(c.offset) ? c : null
  } catch {
    return null
  }
}

export function saveCalibration(c: Calibration) {
  try {
    localStorage.setItem(CALIBRATION.storageKey, JSON.stringify(c))
  } catch {
    /* storage blocked: the offset still applies for this session */
  }
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Offset = median of (tap − beat); spread = median absolute deviation. Robust to one stray tap. */
export function measure(deltas: number[]): Calibration | null {
  if (deltas.length < CALIBRATION.minTaps) return null
  const offset = median(deltas)
  const spread = median(deltas.map((d) => Math.abs(d - offset)))
  return { offset, spread, taps: deltas.length, at: new Date().toISOString() }
}
