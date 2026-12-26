import { useCallback, useEffect, useMemo, useState } from 'react'
import Backdrop from './Backdrop'
import Calibration from './Calibration'
import { loadCalibration, type Calibration as Cal } from './calibrationStore'
import { SONGS, validateChart, type Difficulty } from './chart'
import { KEY_LABELS, type Judgement } from './constants'
import { loadTrack, unlockAudio } from './audio'
import Play, { type RunResult } from './Play'
import './font' // the pixel face: requested when this chunk loads, never by DAY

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
    <div className="fixed inset-0 z-veil overflow-auto bg-night-bg font-pixel text-night-ink">
      {/* the stage behind the title and results; calibration stays flat black, Play draws its own */}
      {(screen === 'title' || screen === 'results') && <Backdrop />}
      {/* always visible, so nobody is trapped */}
      <button
        type="button"
        onClick={onExit}
        className="fixed left-4 top-4 z-10 max-w-[calc(100vw-2rem)] border-2 border-night-muted bg-night-bg px-4 py-2 text-left text-px-16 uppercase text-night-ink"
      >
        <span className="visual">← Skip to the portfolio</span>
        <span aria-hidden className="hit" />
      </button>

      <div className="relative flex min-h-full items-center justify-center py-24">
        {screen === 'title' && (
          <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-8 px-4 text-center">
            <p className="bg-night-bg px-3 py-2 text-px-16 uppercase text-night-pink">Night set</p>
            <h1 className="bg-night-bg px-3 py-2 text-px-32 uppercase text-night-ink">{song.title}</h1>
            <p className="bg-night-bg px-3 py-2 text-px-16 uppercase text-night-soft">
              {song.bpm} BPM · {DIFFICULTY} · {notes.length} notes
            </p>
            {song.placeholder && (
              <p
                role="note"
                className="border-2 border-dashed border-night-amber bg-night-bg px-4 py-4 text-px-16-loose text-night-amber"
              >
                <span className="mb-2 block uppercase">Placeholder audio</span>
                {song.placeholder.label}
              </p>
            )}
            <p className="bg-night-bg px-3 py-2 text-px-16-loose text-night-soft">
              Keys <span className="uppercase text-night-ink">{KEY_LABELS[KEYMAP].join(' · ')}</span>. Esc quits a run.
            </p>
            <button type="button" onClick={play} className="relative bg-night-lime px-8 py-4 text-px-16 uppercase text-night-bg">
              <span className="visual">{cal ? 'Play' : 'Calibrate, then play'}</span>
              <span aria-hidden className="hit" />
            </button>
            {cal && (
              <button type="button" onClick={() => setScreen('calibrate')} className="relative bg-night-bg px-4 py-2 text-px-16 uppercase text-night-ink underline">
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
              <p className="pointer-events-none fixed bottom-2 left-1/2 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 border-2 border-night-amber bg-night-bg px-4 py-2 text-center text-px-16 uppercase text-night-amber">
                Placeholder audio, not Saurav’s playing
              </p>
            )}
          </div>
        )}

        {screen === 'results' && result && (
          <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-8 px-4 text-center">
            <p className="bg-night-bg px-3 py-2 text-px-16 uppercase text-night-pink">Set complete</p>
            <p className="bg-night-bg px-3 py-2 text-px-32 tabular-nums text-night-ink">{result.score.toLocaleString()}</p>
            <dl className="grid w-full grid-cols-1 gap-4 text-left sm:grid-cols-2">
              {(
                [
                  ['Accuracy', pct(result.accuracy)],
                  ['Max combo', String(result.maxCombo)],
                  ['Mean offset', result.meanDelta === null ? '—' : ms(result.meanDelta)],
                  ['Notes', String(result.notes)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="border-2 border-night-muted bg-night-panel p-4">
                  <dt className="text-px-16 uppercase text-night-soft">{k}</dt>
                  <dd className="mt-2 text-px-16 tabular-nums text-night-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="bg-night-bg px-3 py-2 text-px-16-loose uppercase text-night-soft">
              {(['perfect', 'good', 'ok', 'miss'] as Judgement[]).map((j, i) => (
                <span key={j}>
                  {i > 0 && ' · '}
                  <span className="whitespace-nowrap">{`${j} ${result.counts[j]}`}</span>
                </span>
              ))}
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <button type="button" onClick={play} className="relative bg-night-lime px-6 py-4 text-px-16 uppercase text-night-bg">
                <span className="visual">Play again</span>
                <span aria-hidden className="hit" />
              </button>
              <button type="button" onClick={() => setScreen('title')} className="relative border-2 border-night-muted bg-night-bg px-6 py-4 text-px-16 uppercase text-night-ink">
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
