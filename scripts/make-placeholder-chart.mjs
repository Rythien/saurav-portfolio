// Writes src/night/songs/placeholder-pattern.json: the B1 stand-in song.
// Deterministic (seeded), so re-running gives the same chart. Edit the JSON by hand freely.
// Usage: node scripts/make-placeholder-chart.mjs
import { writeFileSync, mkdirSync } from 'node:fs'

const BPM = 112
const OFFSET = 0.5 // first downbeat, seconds into the audio
const BARS = 22 // 22 bars of 4/4 at 112 BPM ≈ 47 s
const INTRO_BARS = 1 // one bar of groove before the first note, to find the pulse

let seed = 20261207
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)

const beat = 60 / BPM
const notes = []
let lane = 2
let lastTime = -1
for (let bar = INTRO_BARS; bar < BARS; bar++) {
  // two-bar phrases: the second bar of each phrase gets busier
  const busy = bar % 2 === 1
  for (let eighth = 0; eighth < 8; eighth++) {
    const onBeat = eighth % 2 === 0
    const p = onBeat ? 0.82 : busy ? 0.5 : 0.25
    if (rand() > p) continue
    const time = +(OFFSET + (bar * 4 + eighth / 2) * beat).toFixed(3)
    // lane walk: mostly neighbours, sometimes a jump; never off the board
    const step = rand() < 0.7 ? (rand() < 0.5 ? -1 : 1) : rand() < 0.5 ? -2 : 2
    // reflect off the edges (clamping piles notes up on the outer lanes)
    lane = lane + step < 0 || lane + step > 4 ? lane - step : lane + step
    // no same-lane repeat closer than a beat (keeps Medium readable)
    const prev = notes[notes.length - 1]
    if (prev && prev.lane === lane && time - lastTime < beat - 1e-6) lane = lane === 0 ? 1 : lane === 4 ? 3 : lane + (rand() < 0.5 ? -1 : 1)
    notes.push({ time, lane, type: 'tap' })
    lastTime = time
  }
}

const song = {
  id: 'placeholder-pattern',
  title: 'Placeholder Pattern',
  artist: 'Synthesised stand-in (not Saurav)',
  bpm: BPM,
  offset: OFFSET,
  length: +(OFFSET + BARS * 4 * beat + 1.5).toFixed(3),
  audio: null,
  placeholder: {
    kind: 'synth',
    label: 'Placeholder audio: a synthesised click-and-pluck pattern standing in until Saurav records his riffs.',
  },
  charts: { medium: notes },
}

mkdirSync('src/night/songs', { recursive: true })
writeFileSync('src/night/songs/placeholder-pattern.json', JSON.stringify(song, null, 2) + '\n')
console.log(`wrote ${notes.length} notes, ${song.length}s`)
