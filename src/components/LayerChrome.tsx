import { useLayoutEffect, useRef } from 'react'
import { CHAPTERS } from '../lib/chapters'
import { registerSpine, useCurrentChapter } from '../lib/spine'
import { PROFILE } from '../profile'

/**
 * The playhead alone. Inside a mix-blend-mode: difference group (the hero) the signal is drawn as
 * |signal − ground|: near-red on night, CYAN on paper, so it would change colour crossing the tear.
 * There the blended copy omits it (playhead={false}) and this one is painted unblended beside it.
 */
export function ChromePlayhead() {
  return (
    <div aria-hidden className="pointer-events-none fixed left-rail top-[75svh] z-[1] hidden md:block">
      <span className="block h-[2px] w-3 -translate-x-[5px] bg-signal" />
    </div>
  )
}

/**
 * Per-layer fixed chrome: the spine and the vertical wordmark.
 *
 * Rendered inside every <Layer> body and position:fixed, so the layer's wipe clip-path clips
 * it: each copy is visible exactly where its layer is, in that layer's tokens. They recolour at
 * the wipe front instead of fighting it, and their contrast is always that surface's own.
 *
 *  - Spine (left edge, inside the page padding): rule, four chapter ticks, a signal playhead on
 *    the heading-reveal line, and the current chapter set vertically beside it. The label is
 *    hidden on statement-only surfaces (no mono labels on red). The whole spine is md and up:
 *    below md there is one margin and no chrome rail on the left (RAIL, tailwind.config.ts).
 *  - Wordmark (right edge, ≥ xl only): the alias, vertical, in the condensed chapter register.
 *    Layer bodies reserve a right gutter for it (--gutter-r) so it never overlaps content.
 *
 * All of it sits on the CHROME RAIL (--rail, tailwind.config.ts), not the content margin.
 *
 * Decorative and duplicated per layer: aria-hidden, pointer-events none.
 */
export default function LayerChrome({ playhead = true, wordmark = true }: { playhead?: boolean; wordmark?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const ch = useCurrentChapter()

  useLayoutEffect(() => registerSpine(ref.current!.querySelector<HTMLElement>('[data-tick-track]')!, [...ref.current!.querySelectorAll<HTMLElement>('[data-tick]')]), [])

  return (
    <div ref={ref} aria-hidden className="pointer-events-none">
      {/* rule + chapter ticks */}
      <div data-spine className="fixed bottom-4 left-rail top-[calc(var(--header-h)+1rem)] z-[1] hidden w-px bg-ink/30 md:block">
        {/* one track per copy moves with the scroll; each tick rests in it at its chapter's start (lib/spine.ts) */}
        <span data-tick-track className="absolute left-0 top-0">
          {CHAPTERS.map((c) => (
            <span key={c.n} data-tick className="absolute -left-1 top-0 h-px w-[9px] bg-ink" />
          ))}
        </span>
      </div>
      {/* playhead on the heading-reveal line, with the current chapter */}
      <div className="fixed left-rail top-[75svh] z-[1] hidden md:block">
        {playhead && <span className="block h-[2px] w-3 -translate-x-[5px] bg-signal" />}
        <span data-chrome-label className="label absolute left-2 top-2 whitespace-nowrap text-ink [writing-mode:vertical-rl]">
          {CHAPTERS[ch].n} {CHAPTERS[ch].name}
        </span>
      </div>
      {/* the alias, vertical, in its reserved right gutter */}
      {wordmark && (
        <p className="chapter-title wordmark-on-rail fixed right-rail top-[calc(var(--header-h)+1.5rem)] z-[1] hidden whitespace-nowrap text-wordmark text-ink [writing-mode:vertical-rl] xl:block">
          {PROFILE.alias}
        </p>
      )}
    </div>
  )
}
