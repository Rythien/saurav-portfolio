import { gsap } from 'gsap'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import GeminiHead from '../components/GeminiHead'
import LayerChrome from '../components/LayerChrome'
import { whenIntroLifted } from '../lib/intro'
import { DUR, EASE, STAGGER, TEAR, prefersReducedMotion } from '../lib/motion'
import { BAND, filterFor, prepareTear, staticBand } from '../lib/tear'
import { HEAD_GROUND_FILTER } from '../components/headFrame'
import { PROFILE } from '../profile'

/**
 * Hero: the duality, stated. His own structure (networks by day; cafe sites and riffs after
 * hours) is the structure of the whole site, so the first screen is split by it:
 *
 *   paper   BY DAY, left, the condensed chapter register at its largest
 *   ~~~~~   a torn edge: the chapter wipes' noise field, frozen, from its own region of the tile
 *   night   BY NIGHT, right-aligned; the head straight on the surface (stage = night, no card)
 *
 * The torn paper band paints ABOVE the head, so the tear bites into his crown: the head
 * straddles the edge with no matting (its own dark surround only ever sits on night).
 *
 * Chrome: the layer's own copy of the spine/wordmark is hidden here (--chrome-clip, Layer.tsx) and
 * ONE copy runs in mix-blend-mode: difference, in paper (#EEF0F3): over paper it comes out ink-dark,
 * over night paper-light, pixel by pixel, so it follows the torn edge exactly. Two clipped copies
 * switching at a straight line cut letters out of the wordmark wherever the tear crossed it.
 *
 * Copy: heroSupport, verbatim. Reduced motion: the tear is static anyway; only the intro becomes
 * a fade (the head's own idle handles itself).
 *
 *   ≥lg  head absolute at the left of the night field, BY NIGHT bottom-right, the line beside BY DAY
 *   <lg  head, then BY NIGHT, then the line; below sm each phrase stacks (BY / DAY, BY / NIGHT)
 */

type Band = NonNullable<ReturnType<typeof staticBand>> & { filter: string }

export default function HeroSection() {
  const root = useRef<HTMLElement>(null)
  const [band, setBand] = useState<Band | null>(null)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root)
      const lines = q('[data-line]')
      const rise = q('[data-rise]')
      const stage = q('[data-stage]')

      if (prefersReducedMotion()) {
        gsap.set([lines, rise, stage], { opacity: 0 })
        whenIntroLifted(() => gsap.to([stage, lines, rise], { opacity: 1, duration: DUR.standard, ease: EASE.state.gsap }))
        return
      }

      gsap.set(lines, { yPercent: 110 })
      gsap.set(rise, { opacity: 0, y: 16 })
      gsap.set(stage, { opacity: 0 })

      whenIntroLifted(() => {
        gsap
          .timeline({ defaults: { ease: EASE.enter.gsap } })
          .to(stage, { opacity: 1, duration: DUR.grand }, 0)
          .to(lines, { yPercent: 0, duration: DUR.grand, stagger: STAGGER.standard }, STAGGER.standard)
          .to(rise, { opacity: 1, y: 0, duration: DUR.standard }, STAGGER.standard * 4)
      })
    }, root)
    return () => ctx.revert()
  }, [])

  // the static tear: the wipe's noise (rendered once, in a worker), in this surface's paper.
  // Built regardless of reduced motion: it never moves.
  useEffect(() => {
    let live = true
    const paper = getComputedStyle(root.current!).getPropertyValue('--paper')
    prepareTear(paper).then(() => {
      const b = staticBand(TEAR.heroZ, TEAR.heroRegion)
      if (live && b) setBand({ ...b, filter: filterFor(paper) })
    })
    return () => {
      live = false
    }
  }, [])

  // the layer's own chrome copy is replaced, in this layer only, by the blended one below
  useLayoutEffect(() => {
    const body = root.current!.closest<HTMLElement>('[data-layer-body]')
    body?.style.setProperty('--chrome-clip', 'inset(0px 0px 100% 0px)')
    return () => {
      body?.style.removeProperty('--chrome-clip')
    }
  }, [])

  const words = (a: string, b: string) => (
    <span className="line-mask">
      <span data-line className="block">
        <span className="block sm:inline">{a}</span> <span className="block sm:inline">{b}</span>
      </span>
    </span>
  )

  return (
    <section ref={root} id="home" aria-labelledby="hero-title" className="relative flex min-h-[100svh] flex-col pt-header">
      <h1 id="hero-title" className="sr-only">
        By day, by night
      </h1>

      {/* ── DAY ── */}
      <div className="page-pad mx-auto w-full max-w-page pb-8 pt-3 md:pt-6 lg:flex lg:items-end lg:justify-between lg:gap-12 lg:pb-10">
        <p aria-hidden className="chapter-title text-duality-stack text-ink sm:text-duality">
          {words('By', 'day')}
        </p>
        <p data-rise className="hidden max-w-[30ch] text-body-l text-ink-2 lg:mb-2 lg:block">
          {PROFILE.heroSupport}
        </p>
      </div>

      {/* ── NIGHT: full bleed, through the wordmark's gutter ── */}
      <div
        data-surface="night"
        className="relative flex flex-1 flex-col overflow-clip bg-paper text-ink"
        style={{ marginRight: 'calc(-1 * var(--gutter-r))', paddingRight: 'var(--gutter-r)' }}
      >
        {/* the head, on the surface itself: stage and night are one colour */}
        <div
          data-stage
          className="relative mx-auto aspect-[720/870] h-[clamp(14rem,34svh,24rem)] lg:absolute lg:inset-y-0 lg:left-[max(1.5rem,5vw)] lg:mx-0 lg:h-auto"
          style={{ filter: HEAD_GROUND_FILTER }}
        >
          <GeminiHead className="absolute inset-0" />
        </div>

        {/* the torn edge: paper, tearing down into night, above the head (it bites the crown). NO
            z-index: the blended chrome (a z-0 stacking context, below) must paint over it */}
        {band && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0"
            style={{
              top: -band.full,
              height: BAND,
              transform: 'scaleY(-1)',
              backgroundImage: band.image,
              backgroundPosition: band.position,
              backgroundSize: `100% 100%, ${TEAR.tile[0]}px ${TEAR.tile[1]}px`,
              backgroundRepeat: 'no-repeat, repeat',
              backgroundBlendMode: 'screen, normal',
              filter: band.filter,
            }}
          />
        )}

        <div className="page-pad relative z-[2] mx-auto mt-auto w-full max-w-page pb-8 pt-6 lg:pb-10">
          <p aria-hidden className="chapter-title text-right text-duality-stack text-ink sm:text-duality">
            {words('By', 'night')}
          </p>
          <p data-rise className="mt-6 max-w-[34ch] text-body-l text-ink-2 lg:hidden">
            {PROFILE.heroSupport}
          </p>
        </div>
      </div>

      {/* the chrome, blended (see above). No clip-path or z-index on this wrapper: either would
          isolate it and leave difference nothing to blend with */}
      <div aria-hidden data-surface="night" className="pointer-events-none mix-blend-difference">
        <LayerChrome />
      </div>
    </section>
  )
}
