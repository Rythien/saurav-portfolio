import type { ChartNote } from './chart'
import { MULTIPLIERS, SCORE, SHOW_OFFSET_FOR, WINDOWS, type Judgement } from './constants'

export type HitEvent = {
  judgement: Judgement
  lane: number
  /** Signed seconds: negative = early, positive = late. null for a miss. */
  delta: number | null
  /** Whether to show the ms offset (first SHOW_OFFSET_FOR notes). */
  showOffset: boolean
  noteIndex: number
}

const judge = (abs: number): Judgement =>
  abs <= WINDOWS.perfect ? 'perfect' : abs <= WINDOWS.good ? 'good' : abs <= WINDOWS.ok ? 'ok' : 'miss'

export const multiplierFor = (combo: number) => MULTIPLIERS.find(([c]) => combo >= c)?.[1] ?? 1

/**
 * Pure game state for one run. Knows nothing about audio, frames or the DOM:
 * the caller passes song time (seconds into the audio, already corrected by the
 * calibration offset), so it is deterministic and testable.
 */
export class Run {
  readonly notes: ChartNote[]
  readonly results: (Judgement | null)[]
  score = 0
  combo = 0
  maxCombo = 0
  judged = 0
  counts: Record<Judgement, number> = { perfect: 0, good: 0, ok: 0, miss: 0 }
  /** Every hit's signed offset in seconds (for the results / latency report). */
  deltas: number[] = []
  /** First unjudged note index; everything before it is settled. */
  private cursor = 0

  constructor(notes: ChartNote[]) {
    this.notes = notes
    this.results = notes.map(() => null)
  }

  get done() {
    return this.judged === this.notes.length
  }

  get multiplier() {
    return multiplierFor(this.combo)
  }

  /** Accuracy 0–1: perfect 100%, good 66%, ok 33%, miss 0. */
  get accuracy() {
    if (!this.judged) return 1
    const { perfect, good, ok } = this.counts
    return (perfect + good * (2 / 3) + ok * (1 / 3)) / this.judged
  }

  private settle(i: number, j: Judgement, delta: number | null): HitEvent {
    this.results[i] = j
    this.judged++
    this.counts[j]++
    if (j === 'miss') {
      this.combo = 0
    } else {
      this.combo++
      this.maxCombo = Math.max(this.maxCombo, this.combo)
      this.score += SCORE[j] * this.multiplier
      this.deltas.push(delta!)
    }
    while (this.cursor < this.notes.length && this.results[this.cursor] !== null) this.cursor++
    return { judgement: j, lane: this.notes[i].lane, delta, showOffset: this.judged <= SHOW_OFFSET_FOR, noteIndex: i }
  }

  /** A key/tap in `lane` at song time `t`. Returns the judgement, or null if no note was in reach. */
  hit(lane: number, t: number): HitEvent | null {
    let best = -1
    let bestAbs = Infinity
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i]
      if (n.time - t > WINDOWS.ok) break // sorted: nothing later can be in reach
      if (this.results[i] !== null || n.lane !== lane) continue
      const abs = Math.abs(t - n.time)
      if (abs <= WINDOWS.ok && abs < bestAbs) {
        best = i
        bestAbs = abs
      }
    }
    if (best < 0) return null // a stray press: no penalty
    const delta = t - this.notes[best].time
    return this.settle(best, judge(Math.abs(delta)), delta)
  }

  /** Advance to song time `t`: any note now beyond the OK window is a miss. */
  update(t: number): HitEvent[] {
    const out: HitEvent[] = []
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i]
      if (t - n.time <= WINDOWS.ok) break
      if (this.results[i] === null) out.push(this.settle(i, 'miss', null))
    }
    return out
  }
}
