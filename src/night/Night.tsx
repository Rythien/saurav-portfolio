import { useCallback, useEffect, useMemo, useState } from 'react'
import Calibration from './Calibration'
import { loadCalibration, type Calibration as Cal } from './calibrationStore'
import { SONGS, validateChart, type Difficulty } from './chart'
import { KEY_LABELS, type Judgement } from './constants'
import { loadTrack, unlockAudio } from './audio'
import Play, { type RunResult } from './Play'

type Screen = 'title' | 'calibrate' | 'play' | 'results'

const DIFFICULTY: Difficulty = 'medium' // B1: one song, one difficulty
const KEYMAP = 'default' as const

/**
 * NIGHT: the rhythm game. Lazy-loaded, so none of this is in the DAY bundle.
 * B1 scope: one song (a labelled placeholder), one difficulty, five lanes, judgement, score.
 * Calibration is mandatory before the first play; its offset persists.
 */
export default function Night({ onExit }: { onExit: () => void }) {
  const song = SONGS[0]
  const notes = useMemo(() => validateChart(song, DIFFICULTY), [song])
  const [cal, setCal] = useState<Cal | null>(loadCalibration)
  const [screen, setScreen] = useState<Screen>('title')
  const [result, setResult] = useState<RunResult | null>(null)
  const [runKey, setRunKey] = useState(0)

  // start decoding on the title screen, so Play does not wait (errors surface in Play)
  useEffect(() => {
    loadTrack(song, notes).catch(() => {})
  }, [song, notes])

  const play = async () => {
    await unlockAudio() // inside the click: browsers only start audio from a gesture
    if (!cal) return setScreen('calibrate')
    setRunKey((k) => k + 1)
    setScreen('play')
  }
  const onDone = useCallback((r: RunResult) => {
    setResult(r)
    setScreen('results')
  }, [])
  const onQuit = useCallback(() => setScreen('title'), [])

  const ms = (s: number) => `${s >= 0 ? '+' : '−'}${Math.abs(Math.round(s * 1000))} ms`
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`

  return (
    <div className="fixed inset-0 z-veil overflow-auto bg-[#050507] text-white">
      {/* always visible, so nobody is trapped */}
      <button
        type="button"
        onClick={onExit}
        className="label fixed left-4 top-4 z-10 rounded-full border-2 border-white/40 bg-black/60 px-4 py-2 text-white"
      >
        <span className="visual">← Skip to the portfolio</span>
        <span aria-hidden className="hit" />
      </button>

      <div className="flex min-h-full items-center justify-center py-20">
        {screen === 'title' && (
          <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-7 px-5 text-center">
            <p className="label text-[#FF2E88]">Night set</p>
            <h1 className="statement text-display-m text-white">{song.title}</h1>
            <p className="label text-white/85">
              {song.bpm} BPM · {DIFFICULTY} · {notes.length} notes
            </p>
            {song.placeholder && (
              <p
                role="note"
                className="rounded-2xl border-2 border-dashed border-[#FFB020] px-5 py-4 text-body text-[#FFB020]"
              >
                <span className="label mb-1 block">Placeholder audio</span>
                {song.placeholder.label}
              </p>
            )}
            <p className="text-body text-white/85">
              Keys <span className="label text-white">{KEY_LABELS[KEYMAP].join(' · ')}</span>. Esc quits a run.
            </p>
            <button type="button" onClick={play} className="label relative rounded-full bg-[#B8FF3B] px-8 py-3.5 text-black">
              <span className="visual">{cal ? 'Play' : 'Calibrate, then play'}</span>
              <span aria-hidden className="hit" />
            </button>
            {cal && (
              <button type="button" onClick={() => setScreen('calibrate')} className="label relative px-4 py-2 text-white underline">
                <span className="visual">Recalibrate (now {ms(cal.offset)})</span>
                <span aria-hidden className="hit" />
              </button>
            )}
          </div>
        )}

        {screen === 'calibrate' && (
          <Calibration
            previous={cal}
            onDone={(c) => {
              setCal(c)
              setRunKey((k) => k + 1)
              setScreen('play')
            }}
          />
        )}

        {screen === 'play' && cal && (
          <div className="fixed inset-0">
            <Play key={runKey} song={song} notes={notes} offset={cal.offset} keymap={KEYMAP} onDone={onDone} onQuit={onQuit} />
            {song.placeholder && (
              <p className="label pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-[#FFB020] px-3 py-1 text-[#FFB020]">
                Placeholder audio, not Saurav’s playing
              </p>
            )}
          </div>
        )}

        {screen === 'results' && result && (
          <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 px-5 text-center">
            <p className="label text-[#FF2E88]">Set complete</p>
            <p className="statement text-display-m tabular-nums text-white">{result.score.toLocaleString()}</p>
            <dl className="grid w-full grid-cols-2 gap-4 text-left sm:grid-cols-4">
              {(
                [
                  ['Accuracy', pct(result.accuracy)],
                  ['Max combo', String(result.maxCombo)],
                  ['Mean offset', result.meanDelta === null ? '—' : ms(result.meanDelta)],
                  ['Notes', String(result.notes)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/20 p-3">
                  <dt className="label text-white/80">{k}</dt>
                  <dd className="mt-1 font-mono text-lg font-medium tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="label text-white/90">
              {(['perfect', 'good', 'ok', 'miss'] as Judgement[]).map((j) => `${j} ${result.counts[j]}`).join(' · ')}
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={play} className="label relative rounded-full bg-[#B8FF3B] px-6 py-3 text-black">
                <span className="visual">Play again</span>
                <span aria-hidden className="hit" />
              </button>
              <button type="button" onClick={() => setScreen('title')} className="label relative rounded-full border-2 border-white/40 px-6 py-3">
                <span className="visual">Back</span>
                <span aria-hidden className="hit" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
