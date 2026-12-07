import { gsap } from 'gsap'
import { ArrowDownRight } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import GeminiHead from '../components/GeminiHead'
import { PressLink, SwapLabel } from '../components/Pressable'
import Ticker from '../components/Ticker'
import { whenIntroLifted } from '../lib/intro'
import { DUR, EASE, STAGGER, prefersReducedMotion } from '../lib/motion'
import { PROFILE } from '../profile'

/**
 * Hero. The animated head is the subject, on its own dark stage (the render is on
 * black, so it needs a dark ground on the DAY palette). Beside it, a still two-line
 * statement — what he does, for whom — built from profile.ts. The moving information
 * lives in the ticker along the bottom, never in the sentence.
 *
 * Layout: every block owns its grid cell; nothing overlaps at rest.
 *   ≥lg  [ statement | stage ]   then ticker
 *   <lg  stage, statement, CTA, ticker — CTA above the fold at 390px.
 */

const TICKER_ITEMS = [...PROFILE.skills, PROFILE.location, ...(PROFILE.availability ? [PROFILE.availability] : [])]

export default function HeroSection() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root)
      const lines = q('[data-line]')
      const rise = q('[data-rise]')
      const stage = q('[data-stage]')
      const ticker = q('[data-ticker]')

      if (prefersReducedMotion()) {
        gsap.set([lines, rise, stage, ticker], { opacity: 0 })
        whenIntroLifted(() =>
          gsap.to([stage, lines, rise, ticker], { opacity: 1, duration: DUR.standard, ease: EASE.state.gsap }),
        )
        return
      }

      gsap.set(lines, { yPercent: 110 })
      gsap.set(rise, { opacity: 0, y: 16 })
      gsap.set(stage, { clipPath: 'inset(12% 12% 12% 12% round 32px)', opacity: 0 })
      gsap.set(ticker, { opacity: 0 })

      whenIntroLifted(() => {
        gsap
          .timeline({ defaults: { ease: EASE.enter.gsap } })
          .to(stage, { clipPath: 'inset(0% 0% 0% 0% round 28px)', opacity: 1, duration: DUR.grand }, 0)
          .to(lines, { yPercent: 0, duration: DUR.grand, stagger: STAGGER.standard }, STAGGER.standard)
          .to(rise, { opacity: 1, y: 0, duration: DUR.standard, stagger: STAGGER.standard }, STAGGER.standard * 4)
          .to(ticker, { opacity: 1, duration: DUR.standard }, STAGGER.standard * 6)
      })
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={root}
      id="home"
      aria-labelledby="hero-statement"
      className="relative flex min-h-[100svh] flex-col bg-paper pt-header"
    >
      <div data-skew className="page-pad mx-auto grid w-full max-w-page flex-1 gap-5 [align-content:safe_center] py-4 md:gap-10 md:py-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
        {/* ── Statement ── */}
        <div className="order-2 min-w-0 [container-type:inline-size] lg:order-1">
          <p data-rise className="label mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink md:mb-8">
            <span aria-hidden className="h-2 w-2 rounded-full bg-signal" />
            <span>{PROFILE.role}</span>
            <span aria-hidden className="hidden sm:inline">/</span>
            <span className="hidden sm:inline">{PROFILE.company}</span>
          </p>

          <h1 id="hero-statement" className="statement text-display-l text-ink lg:text-display-fit lg:[&_[data-line]]:whitespace-nowrap">
            <span className="line-mask">
              <span data-line className="block">
                Securing networks,
              </span>
            </span>
            <span className="line-mask">
              <span data-line className="block">
                building for <span className="accent-word text-signal">cafes</span>.
              </span>
            </span>
          </h1>

          <p data-rise className="mt-4 max-w-[34rem] text-body-l text-ink-2 md:mt-8">
            {PROFILE.heroSupport}
          </p>

          <div data-rise className="mt-5 md:mt-10">
            <PressLink
              href="#projects"
              cursor="Scroll"
              className="rounded-full"
              visualClassName="label items-center gap-4 rounded-full bg-ink py-3 pl-6 pr-3 text-paper"
            >
              <SwapLabel>See the work</SwapLabel>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-signal">
                <ArrowDownRight
                  size={18}
                  strokeWidth={2.5}
                  className="transition-transform duration-quick ease-enter group-hover:rotate-[-45deg]"
                />
              </span>
            </PressLink>
          </div>
        </div>

        {/* ── Stage: the head, on its own dark ground ── */}
        <div
          data-stage
          className="relative order-1 h-[30svh] min-h-[190px] overflow-clip rounded-[28px] bg-stage lg:order-2 lg:h-[min(70svh,720px)]"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
            style={{ background: 'radial-gradient(60% 70% at 50% 100%, rgb(229 55 12 / 0.28), transparent 70%)' }}
          />
          <GeminiHead className="absolute inset-0" />
          <div
            aria-hidden
            className="label pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4 text-paper md:p-5"
          >
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-signal" />
              {PROFILE.firstName}
            </span>
            <span>SYD</span>
          </div>
        </div>
      </div>

      {/* ── Ticker: disciplines (+ availability once confirmed) ── */}
      <div data-ticker className="border-t border-rule">
        <Ticker
          label={`Disciplines: ${TICKER_ITEMS.join(', ')}.`}
          items={TICKER_ITEMS}
          className="label py-3.5 text-ink md:py-4"
        />
      </div>
    </section>
  )
}
