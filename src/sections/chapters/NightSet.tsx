import { PressLink, SwapLabel } from '../../components/Pressable'
import { inkL } from '../../lib/ink'
import { KEY_LABELS, LANES } from '../../night/constants'

const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

/**
 * The finale of chapter 04 (night surface, the last layer): a title card for the game, built from
 * the game's own facts, not copy. Read from src/night (constants only: the DAY bundle takes two
 * small arrays, never the engine or the chart):
 *   NIGHT SET             the game's own title (Night.tsx)
 *   FIVE LANES            LANES
 *   D · F · SPACE · J · K KEY_LABELS.default
 *   ONE TRACK · IN PROGRESS
 *                         one song, placeholder audio (src/night/songs). Literal, because reading
 *                         the chart here would pull it into DAY: when real riffs arrive this line
 *                         becomes a track count and nothing else changes.
 *   CALIBRATION REQUIRED FIRST
 *                         Night.tsx sends a first run to calibration; the offset persists.
 * Mono labels; the chapter register for the title; signal on PLAY only (4.74:1 on night).
 */
export default function NightSet() {
  return (
    <section id="night-set" aria-labelledby="night-set-title" className="page-pad mx-auto w-full max-w-page py-20">
      <h2 id="night-set-title" className="chapter-title text-chapter text-ink" {...inkL('Night set')}>
        Night set
      </h2>
      <ul className="label mt-8 flex flex-col gap-3 text-ink md:mt-10">
        <li>{WORD[LANES] ?? LANES} lanes</li>
        <li>{KEY_LABELS.default.join(' · ')}</li>
        <li>One track · in progress</li>
        <li>Calibration required first</li>
      </ul>
      <PressLink href="#night" data-expect="night" className="mt-10 rounded-full md:mt-12" visualClassName="label items-center gap-2 py-2 text-signal">
        <SwapLabel>Play →</SwapLabel>
      </PressLink>
    </section>
  )
}
