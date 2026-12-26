import { useEffect, useRef } from 'react'
import { PressLink } from '../../components/Pressable'
import { inkL } from '../../lib/ink'
import { KEY_LABELS, LANES } from '../../night/constants'

const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

/**
 * The finale of chapter 04 (night surface, the last layer): a full-screen live preview of the game
 * (night/teaser.ts, its own draw functions) under its title card. The card is the game's own facts,
 * not copy:
 *   NIGHT SET             the game's own title (Night.tsx)
 *   FIVE LANES            LANES
 *   D · F · SPACE · J · K KEY_LABELS.default
 *   ONE TRACK · IN PROGRESS
 *                         one song, placeholder audio (src/night/songs). Literal, because reading
 *                         the chart here would pull it into DAY: when real riffs arrive this line
 *                         becomes a track count and nothing else changes.
 *   CALIBRATION REQUIRED FIRST
 *                         Night.tsx sends a first run to calibration; the offset persists.
 * DAY's bundle takes night/constants.ts only. The preview (renderer, stage, guitarist) is its own
 * chunk, fetched when the section is within one screen of view (scripts/check-teaser.cjs).
 * From lg the card lies over the preview, top left; below lg: title, preview (cropped), card.
 */
export default function NightSet() {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let dead = false
    let stop: (() => void) | undefined
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        near.disconnect()
        import('../../night/teaser').then(
          (m) => {
            if (!dead) stop = m.startTeaser(canvas.current!, box.current!)
          },
          () => {}, // offline: the card stands alone
        )
      },
      { rootMargin: '100% 0px' },
    )
    // the LAYER's frame, not the preview: the wipe clips the layer's body, and Chromium counts a clipped-away
    // target as not intersecting, so watching the preview would load it only once it was already on screen
    near.observe(box.current!.closest('[data-layer]') ?? box.current!)
    return () => {
      dead = true
      near.disconnect()
      stop?.()
    }
  }, [])

  return (
    <section id="night-set" aria-labelledby="night-set-title" className="relative w-full py-20 lg:h-[100svh] lg:min-h-[36rem] lg:py-0">
      <h2
        id="night-set-title"
        className="page-pad chapter-title relative z-[2] w-fit text-chapter text-ink lg:pt-[calc(var(--header-h)+1.5rem)]"
        {...inkL('Night set')}
      >
        Night set
      </h2>
      <div ref={box} aria-hidden className="pointer-events-none relative mt-8 aspect-[375/242] w-full overflow-hidden lg:absolute lg:inset-y-0 lg:left-0 lg:right-[calc(-1*var(--gutter-r))] lg:mt-0 lg:aspect-auto lg:w-auto">
        <canvas ref={canvas} data-teaser className="absolute [image-rendering:pixelated]" />
      </div>
      <div className="page-pad relative z-[2] mt-8 w-fit lg:mt-6">
        <ul className="label flex flex-col items-start gap-1 text-ink">
          {[`${WORD[LANES] ?? LANES} lanes`, KEY_LABELS.default.join(' · '), 'One track · in progress', 'Calibration required first'].map((line) => (
            <li key={line} className="bg-paper py-1 lg:px-2">
              {line}
            </li>
          ))}
        </ul>
        <PressLink href="#night" data-expect="night" className="mt-8 rounded-full" visualClassName="label items-center rounded-full bg-signal px-5 py-3 text-paper">
          Play
        </PressLink>
      </div>
    </section>
  )
}
