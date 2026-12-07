import { LANES } from './constants'

/**
 * CHART FORMAT — one JSON file per song in src/night/songs/, hand-editable.
 *
 *  {
 *    "id": "riff-1",
 *    "title": "…", "artist": "Saurav Shrestha",
 *    "bpm": 112,                 // tempo, for the count-in and grid
 *    "offset": 0.0,              // seconds into the audio of the first downbeat
 *    "length": 48,               // seconds of audio
 *    "audio": { "ogg": "/audio/riff-1.ogg", "m4a": "/audio/riff-1.m4a" },   // files in public/audio/
 *    "charts": { "medium": [ { "time": 1.25, "lane": 2, "type": "tap" }, … ] }
 *  }
 *
 * `time` is seconds from the start of the audio file. Lanes are 0–4, left → right.
 * `type` is "tap" or "hold" (holds carry "duration" in seconds; the engine plays taps in B1).
 *
 * A song with "audio": null must carry a "placeholder" block instead; it is then
 * synthesised from its own chart (see audio.ts). Swapping in a recording is: drop the
 * .ogg/.m4a in public/audio/, set "audio", delete "placeholder", re-time the chart.
 */

export type NoteType = 'tap' | 'hold'
export type Lane = 0 | 1 | 2 | 3 | 4
export type ChartNote = { time: number; lane: Lane; type: NoteType; duration?: number }
export type Difficulty = 'easy' | 'medium' | 'hard'

export type SongChart = {
  id: string
  title: string
  artist: string
  bpm: number
  offset: number
  length: number
  audio: { ogg?: string; m4a?: string } | null
  placeholder?: { kind: 'synth'; label: string }
  charts: Partial<Record<Difficulty, ChartNote[]>>
}

/** Throws a readable error for a malformed chart; returns notes sorted by time. */
export function validateChart(song: SongChart, difficulty: Difficulty): ChartNote[] {
  const where = `chart "${song.id}" (${difficulty})`
  if (!(song.bpm > 0)) throw new Error(`${where}: bpm must be > 0`)
  if (!song.audio && !song.placeholder) throw new Error(`${where}: needs "audio" files or a "placeholder" block`)
  const notes = song.charts[difficulty]
  if (!notes?.length) throw new Error(`${where}: no notes`)
  notes.forEach((n, i) => {
    if (!(n.time >= 0)) throw new Error(`${where}: note ${i} has a bad time`)
    if (!Number.isInteger(n.lane) || n.lane < 0 || n.lane >= LANES) throw new Error(`${where}: note ${i} lane must be 0–${LANES - 1}`)
    if (n.type !== 'tap' && n.type !== 'hold') throw new Error(`${where}: note ${i} type must be "tap" or "hold"`)
    if (n.type === 'hold' && !(n.duration! > 0)) throw new Error(`${where}: hold note ${i} needs a duration`)
  })
  return [...notes].sort((a, b) => a.time - b.time || a.lane - b.lane)
}

/** Every song JSON in ./songs is registered automatically: adding a song is a file drop. */
const modules = import.meta.glob<SongChart>('./songs/*.json', { eager: true, import: 'default' })
export const SONGS: SongChart[] = Object.values(modules).sort((a, b) => a.title.localeCompare(b.title))
