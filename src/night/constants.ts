/**
 * NIGHT — game constants. All times are SECONDS on the AudioContext clock.
 * (The portfolio's motion tokens live in src/lib/motion.ts; game timing is separate
 * because it is gameplay, not animation.)
 */

/** Judgement windows, ± seconds from the note. */
export const WINDOWS = {
  perfect: 0.035,
  good: 0.075,
  ok: 0.11,
} as const

export type Judgement = 'perfect' | 'good' | 'ok' | 'miss'

export const LANES = 5

/** KeyboardEvent.code per lane, left → right. Space sits in the middle lane, under the thumbs. */
export const KEYMAPS = {
  default: ['KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK'],
  alt: ['KeyA', 'KeyS', 'Space', 'KeyD', 'KeyF'],
} as const
export const KEY_LABELS = {
  default: ['D', 'F', 'SPACE', 'J', 'K'],
  alt: ['A', 'S', 'SPACE', 'D', 'F'],
} as const

export const SCORE = { perfect: 300, good: 200, ok: 100, miss: 0 } as const

/** Combo multiplier thresholds, highest first. */
export const MULTIPLIERS: ReadonlyArray<readonly [combo: number, mult: number]> = [
  [50, 4],
  [25, 3],
  [10, 2],
]

/** Show the ±ms offset under the judgement for this many notes. */
export const SHOW_OFFSET_FOR = 8

/** Seconds of chart visible above the hit line. */
export const LOOKAHEAD = 1.4

/**
 * PERSPECTIVE (render only: judgement never reads it). A note dt seconds from the hit line is at
 * track depth z = dt (linear, as before) and is drawn at
 *   y = hitY − (hitY − horizonY) · z / (z + k),   scale = k / (z + k)   (render.ts project()).
 * k is seconds of track: the depth at which everything has shrunk to half. Chosen so the board's far
 * end (z = LOOKAHEAD) sits at y≈70 with half-width 50 against 150 at the hit line, the layout of the
 * reference highway: scale there is k / (LOOKAHEAD + k) = 1/3, so k = LOOKAHEAD / 2 = 0.7. Smaller k
 * crowds the far notes harder; larger flattens toward the old straight drop.
 */
export const PERSPECTIVE_K = 0.7

/** Count-in before the track, in beats. */
export const LEAD_IN_BEATS = 4

/** Silence after the last note before the results screen. */
export const OUTRO = 1.5

/** Logical canvas; upscaled with nearest-neighbour and letterboxed. */
export const VIEW = { w: 480, h: 270 } as const

export const CALIBRATION = {
  bpm: 100,
  countIn: 4,
  beats: 8,
  /** A tap further than this from any beat is ignored. */
  maxDelta: 0.3,
  /** Fewer usable taps than this → ask to retry. */
  minTaps: 5,
  /** Spread (median absolute deviation) above this → flag as inconsistent. */
  maxSpread: 0.04,
  storageKey: 'saurav:night:calibration',
} as const
