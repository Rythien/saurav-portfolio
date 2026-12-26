import { gsap } from 'gsap'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import GeminiHead from '../components/GeminiHead'
import Layer from '../components/Layer'
import LayerChrome, { ChromePlayhead } from '../components/LayerChrome'
import { PressLink } from '../components/Pressable'
import { whenIntroLifted } from '../lib/intro'
import { DUR, EASE, HERO, TEAR, prefersReducedMotion } from '../lib/motion'
import { BAND, curtain, curtainTile, filterFor, prepareTear, staticBand } from '../lib/tear'
import { HEAD_GROUND_FILTER } from '../components/headFrame'
import { inkL, inkR } from '../lib/ink'
import { FULL_NAME, PROFILE } from '../profile'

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
 * Entrance: each phrase is revealed by a torn curtain in its own surface's colour, the SAME field
 * as the band (lib/tear.ts, its third region), so the hero is one material. BY DAY lands, a beat
 * (HERO.beat), then BY NIGHT, revealed from the opposite edge. The band itself sways (TEAR.heroSway):
 * the element moves, on the compositor, so the inversion in the blended chrome travels with it.
 * Only while on screen, never under reduced motion.
 *
 *   ≥lg  head absolute at the left of the night field, BY NIGHT bottom-right, the line beside BY DAY
 *   <lg  head, then BY NIGHT, then the line; below sm each phrase stacks (BY / DAY, BY / NIGHT)
 */

/** The night side's practice, verbatim from PROFILE.skills (selected, not written). */
const NIGHT_PRACTICE = PROFILE.skills.filter((k) => k === 'Cafe Websites' || k === 'Guitar').join(' · ')

/**
 * A mono fact column behind a hairline: beside its phrase from lg, under it below (the hairline
 * turns from vertical to horizontal). Mono label size only: each region keeps two sizes.
 */
function Facts({ children, className, inner }: { children: ReactNode; className?: string; inner?: string }) {
  return (
    <div data-rise className={`flex flex-col gap-4 lg:flex-row lg:gap-6 ${className ?? ''}`}>
      <span aria-hidden className="h-px w-full shrink-0 bg-rule lg:h-auto lg:w-px lg:self-stretch" />
      <div className={`label flex min-w-0 flex-col gap-2 text-ink ${inner ?? ''}`}>{children}</div>
    </div>
  )
}

/**
 * BY NIGHT never reaches the head (lg+, where they sit side by side). It does not at its own size in Archivo;
 * in a fallback face (web font late or blocked) it is far wider, so it is scaled down to the room there is.
 */
function clearHead(phrase: HTMLElement, stage: HTMLElement) {
  phrase.style.fontSize = ''
  if (!window.matchMedia('(min-width: 1024px)').matches) return
  const range = document.createRange()
  range.selectNodeContents(phrase.querySelector('[data-line]')!)
  const boxes = [...range.getClientRects()].filter((r) => r.width)
  const left = Math.min(...boxes.map((r) => r.left))
  const right = Math.max(...boxes.map((r) => r.right))
  const head = stage.getBoundingClientRect()
  const room = right - (head.left + head.width * 0.9) // the frame's outer tenth is empty dark
  if (right - left > room) phrase.style.fontSize = `${(parseFloat(getComputedStyle(phrase).fontSize) * room) / (right - left)}px`
}

type Band = NonNullable<ReturnType<typeof staticBand>> & { filter: string; paper: string }

/**
 * Builds the torn reveal of one phrase ([data-phrase]) and returns its tween and, in seconds into
 * it, when its RIDGE (the torn edge's median) first reaches the text and when it clears the last
 * letter: what the eye reads as "starts" and "lands". Null without the noise. Its curtain ([data-curtain]) covers the phrase's text and travels off it, clipped to the
 * text box ([data-curtain-clip]): its solid part runs on past the phrase, and on night that would
 * sweep a dark block across the head. Right-aligned
 * phrases are revealed from the right (the curtain mirrored). The field is anchored in the section,
 * so each phrase reads its own part of the region and the front moves through a still field.
 */
function tornReveal(p: HTMLElement, section: HTMLElement) {
  const c = curtain(TEAR.heroZ)
  const el = p.querySelector<HTMLElement>('[data-curtain]')
  const clip = p.querySelector<HTMLElement>('[data-curtain-clip]')
  const mask = p.querySelector<HTMLElement>('.line-mask')
  if (!c || !el || !clip || !mask) return null
  const cs = getComputedStyle(p)
  const rtl = cs.textAlign === 'right'
  // glyph extents across (the text nodes' own boxes: the line's spans are full-width blocks below
  // sm), the (untransformed) mask down: the line may be mid-rise
  const walker = document.createTreeWalker(mask, NodeFilter.SHOW_TEXT)
  let x0 = Infinity
  let x1 = -Infinity
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent?.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(n)
    const b = range.getBoundingClientRect()
    x0 = Math.min(x0, b.left)
    x1 = Math.max(x1, b.right)
  }
  if (!(x1 > x0)) return null
  const t = { left: x0, right: x1, width: x1 - x0 }
  const m = mask.getBoundingClientRect()
  const pr = p.getBoundingClientRect()
  const sr = section.getBoundingClientRect()
  const bleed = 0.15 * parseFloat(cs.fontSize)
  const len = t.width + BAND
  const top = m.top - bleed
  const [rx, ry] = TEAR.textRegion
  const ax = -(rx + (rtl ? sr.right - (t.right + c.full) : t.left - c.full - sr.left))
  const ay = -(ry + (top - sr.top))
  Object.assign(clip.style, {
    left: `${t.left - bleed - pr.left}px`,
    top: `${top - pr.top}px`,
    width: `${t.width + 2 * bleed}px`,
    height: `${m.height + 2 * bleed}px`,
  })
  Object.assign(el.style, {
    left: `${(rtl ? t.right + c.full - len : t.left - c.full) - (t.left - bleed)}px`,
    width: `${len}px`,
    backgroundImage: c.image,
    backgroundSize: `100% 100%, ${TEAR.tile[0]}px ${TEAR.tile[1]}px`,
    backgroundRepeat: 'no-repeat, repeat',
    backgroundBlendMode: 'screen, normal',
    filter: filterFor(cs.getPropertyValue('--paper')),
  })
  const at = { s: 0 }
  const paint = () => {
    el.style.transform = rtl ? `translate3d(${-at.s}px, 0, 0) scaleX(-1)` : `translate3d(${at.s}px, 0, 0)`
    el.style.backgroundPosition = curtainTile(ax, ay, at.s)
  }
  paint()
  const travel = t.width + c.full
  const tween = gsap.to(at, {
    s: travel,
    duration: HERO.reveal,
    ease: EASE.state.gsap, // a phrase LANDS at the end, so the beat after it is a real beat
    // shown with its phrase, not before: visibility is inherited, so a visible curtain would show
    // through its still-hidden phrase
    onStart: () => {
      clip.style.visibility = 'visible'
    },
    onUpdate: paint,
    onComplete: () => {
      clip.style.visibility = 'hidden'
    },
  })
  // the ridge sits where the ramp crosses the field's median: (1 − d/zEff)^rampK = ½
  const ridge = TEAR.heroZ * (1 - TEAR.margin) * (1 - Math.pow(0.5, 1 / TEAR.rampK))
  return {
    tween,
    starts: timeAt(ridge / travel),
    lands: timeAt((t.width + ridge) / travel),
  }
}

/** Seconds into a reveal at which EASE.state has covered fraction k of the travel. */
function timeAt(k: number) {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (EASE.state.fn(mid) < k) lo = mid
    else hi = mid
  }
  return hi * HERO.reveal
}

export default function HeroSection() {
  const root = useRef<HTMLElement>(null)
  const [band, setBand] = useState<Band | null>(null)
  const bandRef = useRef<HTMLDivElement>(null)
  const day = useRef<HTMLDivElement>(null)
  const night = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    let live = true
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root)
      const lines = q('[data-line]')
      const rise = q('[data-rise]')
      const stage = q('[data-stage]')
      const phrases = q('[data-phrase]') as HTMLElement[]

      if (prefersReducedMotion()) {
        gsap.set([lines, rise, stage], { opacity: 0 })
        whenIntroLifted(() =>
          gsap.to([stage, lines, rise], {
            opacity: 1,
            duration: DUR.standard,
            ease: EASE.state.gsap,
          }),
        )
        return
      }

      gsap.set(phrases, { autoAlpha: 0 })
      gsap.set(rise, { opacity: 0, y: 16 })
      gsap.set(stage, { opacity: 0 })

      whenIntroLifted(() => {
        prepareTear(getComputedStyle(day.current!).getPropertyValue('--paper')).then(() => {
          if (!live) return
          ctx.add(() => {
            const tl = gsap.timeline()
            tl.to(stage, { opacity: 1, duration: DUR.grand, ease: EASE.enter.gsap }, 0)
            // BY DAY lands, the beat, then BY NIGHT: the gap between one phrase's last letter and the
            // next phrase's first is exactly HERO.beat
            let landed = 0
            phrases.forEach((p, i) => {
              const reveal = tornReveal(p, root.current!)
              const at = i === 0 ? 0 : Math.max(0, landed + HERO.beat - (reveal?.starts ?? 0))
              if (reveal) {
                tl.set(p, { autoAlpha: 1 }, at)
                tl.add(reveal.tween, at)
                landed = at + reveal.lands
              } else {
                // no noise (no worker): the phrase simply fades in, on the same beat
                tl.to(p, { autoAlpha: 1, duration: DUR.standard, ease: EASE.state.gsap }, at)
                landed = at + DUR.standard
              }
            })
            tl.to(
              rise,
              {
                opacity: 1,
                y: 0,
                duration: DUR.standard,
                ease: EASE.enter.gsap,
              },
              landed,
            )
          })
        })
      })
    }, root)
    return () => {
      live = false
      ctx.revert()
    }
  }, [])

  useLayoutEffect(() => {
    const phrase = root.current!.querySelectorAll<HTMLElement>('[data-phrase]')[1]
    const fit = () => clearHead(phrase, night.current!)
    const ro = new ResizeObserver(fit)
    ro.observe(root.current!)
    document.fonts.ready.then(fit)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      ro.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [])

  // the static tear: the wipe's noise (rendered once, in a worker), in this surface's paper.
  // Built regardless of reduced motion: it never moves.
  useEffect(() => {
    let live = true
    const paper = getComputedStyle(day.current!).getPropertyValue('--paper')
    prepareTear(paper).then(() => {
      const b = staticBand(TEAR.heroZ, TEAR.heroRegion)
      if (live && b) setBand({ ...b, filter: filterFor(paper), paper: paper.trim() })
    })
    return () => {
      live = false
    }
  }, [])

  // the band sways: two sines, non-harmonic periods, on the ELEMENT's transform (translate for y,
  // transform for x, so each axis is its own animation). Web Animations on transform run on the
  // compositor in Chromium and Firefox: no per-frame script, and the filtered band is not repainted.
  // Each animation is one period of a sine, sampled, linear between samples (error < 0.5% of amp).
  useEffect(() => {
    if (!band || prefersReducedMotion()) return
    const el = bandRef.current!
    const { amp: wide, ampNarrow, period, narrowBelow } = TEAR.heroSway
    const mq = window.matchMedia(`(max-width: ${narrowBelow - 0.02}px)`)
    const N = 48
    const sine = (a: number, f: (v: number) => Keyframe) =>
      Array.from({ length: N + 1 }, (_, i) => f(Math.round(a * Math.sin((2 * Math.PI * i) / N) * 100) / 100))
    const opts = (s: number): KeyframeAnimationOptions => ({ duration: s * 1000, iterations: Infinity, easing: EASE.linear.css })
    let anims: Animation[] = []
    let visible = true
    const build = () => {
      const amp = mq.matches ? ampNarrow : wide
      // carry the phase over a rebuild, so crossing md changes the reach, not the position in the cycle
      const t = anims[0]?.currentTime ?? 0
      anims.forEach((a) => a.cancel())
      anims = [
        el.animate(
          sine(amp[0], (v) => ({ transform: `translate3d(${v}px, 0, 0) scaleY(-1)` })),
          opts(period[0]),
        ),
        el.animate(
          sine(amp[1], (v) => ({ translate: `0 ${v}px` })),
          opts(period[1]),
        ),
      ]
      anims.forEach((a) => {
        a.currentTime = t
        if (!visible) a.pause()
      })
    }
    build()
    mq.addEventListener('change', build)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      anims.forEach((a) => (visible ? a.play() : a.pause()))
    })
    io.observe(el)
    return () => {
      io.disconnect()
      mq.removeEventListener('change', build)
      anims.forEach((a) => a.cancel())
    }
  }, [band])

  // the night layer's own chrome copy is replaced by the blended one below
  useLayoutEffect(() => {
    const body = night.current!.closest<HTMLElement>('[data-layer-body]')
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
  /** The torn curtain over a phrase (tornReveal); hidden except during the entrance. */
  const veil = (
    <span aria-hidden data-curtain-clip className="pointer-events-none invisible absolute overflow-clip">
      <span data-curtain className="absolute inset-y-0 will-change-transform" />
    </span>
  )

  return (
    <section ref={root} id="home" aria-labelledby="hero-title" className="relative flex min-h-[100svh] flex-col">
      {/* ── DAY: the page's first layer ── */}
      <Layer as="div" surface="paper" bodyClassName="pt-header">
        {/* his name: the masthead shows it (Header); the duality phrases below are decorative */}
        <h1 id="hero-title" className="sr-only">
          {FULL_NAME}
        </h1>

        <div
          ref={day}
          className="page-pad mx-auto w-full max-w-page pb-8 pt-3 md:pt-6 lg:flex lg:items-end lg:justify-between lg:gap-12 lg:pb-10"
        >
          <p aria-hidden data-phrase className="chapter-title relative text-duality-stack text-ink sm:text-duality" {...inkL('By day')}>
            {words('By', 'day')}
            {veil}
          </p>
          {/* the professional facts */}
          <Facts className="mt-6 lg:mb-2 lg:mt-0 lg:w-[26rem]">
            <ul className="flex flex-col gap-2">
              <li>{PROFILE.role}</li>
              <li>{PROFILE.company}</li>
              <li>
                {PROFILE.stats[0].value} {PROFILE.stats[0].label}
              </li>
              <li>{PROFILE.location}</li>
            </ul>
          </Facts>
        </div>
      </Layer>

      {/* ── NIGHT: a layer of its own, so leaving the hero is the scroll wipe like every other boundary.
          It is never wiped IN (still): its top is the static tear below, on screen at first paint.
          It fills the rest of the first screen (flex-1) and grows with its content. overflow-clip: the
          swaying band is wider than the page, and clip-path does not stop it adding scroll width. ── */}
      <Layer as="div" surface="night" still className="flex flex-1 flex-col" bodyClassName="flex flex-1 flex-col overflow-clip">
        {/* the head, on the surface itself: stage and night are one colour */}
        <div
          ref={night}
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
            ref={bandRef}
            aria-hidden
            data-ground={band.paper}
            className="pointer-events-none absolute"
            style={{
              // wider than the field by the sway's reach, each side, so no edge ever shows; the tile
              // shifts by the same so the field is the region chosen for the head
              left: -TEAR.heroSway.amp[0],
              right: -TEAR.heroSway.amp[0],
              top: -band.full,
              height: BAND,
              transform: 'scaleY(-1)',
              backgroundImage: band.image,
              backgroundPosition: `0 0, ${band.origin[0] + TEAR.heroSway.amp[0]}px ${band.origin[1]}px`,
              willChange: 'transform',
              backgroundSize: `100% 100%, ${TEAR.tile[0]}px ${TEAR.tile[1]}px`,
              backgroundRepeat: 'no-repeat, repeat',
              backgroundBlendMode: 'screen, normal',
              filter: band.filter,
            }}
          />
        )}

        <div data-night-copy className="page-pad relative z-[2] mx-auto mt-auto w-full max-w-page pb-8 pt-6 lg:pb-10 lg:pt-48 lg:[@media(max-height:860px)]:pb-2">
          <div className="relative lg:flex lg:flex-col">
            <p
              aria-hidden
              data-phrase
              className="chapter-title relative text-right text-duality-stack text-ink sm:text-duality"
              {...inkR('By night')}
            >
              {words('By', 'night')}
              {veil}
            </p>
            {/* the creative facts, his sentence, and the way into NIGHT: above BY NIGHT from lg, on
                the same right edge as the day column; under it below */}
            {/* From lg the block is IN FLOW above BY NIGHT, under a fixed gap (pt-48, the tear's deepest reach plus the
                sway): on a window too short for both, the hero grows and scrolls; the text never climbs into the tear.
                Short desktop screens also set it in two columns (scripts/check-tear-text.cjs) */}
            <Facts
              className="mt-6 lg:order-first lg:self-end lg:mb-8 lg:mt-0 lg:w-[26rem] lg:[@media(max-height:860px)]:mb-2 lg:[@media(max-height:860px)]:w-[34rem] xl:[@media(max-height:860px)]:w-[40rem]"
              inner="lg:[@media(max-height:860px)]:grid lg:[@media(max-height:860px)]:grid-cols-2 lg:[@media(max-height:860px)]:content-start lg:[@media(max-height:860px)]:gap-x-6"
            >
              <p>{PROFILE.creativeRole}</p>
              <p>{NIGHT_PRACTICE}</p>
              <p className="mt-2 normal-case text-ink-2 lg:[@media(max-height:860px)]:col-start-2 lg:[@media(max-height:860px)]:row-span-3 lg:[@media(max-height:860px)]:row-start-1 lg:[@media(max-height:860px)]:mt-0">{PROFILE.heroSupport}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
                {/* the hero's one signal red. Night paper on signal: 4.74:1 */}
                <PressLink
                  href="#night"
                  data-expect="night"
                  className="rounded-full"
                  visualClassName="label items-center rounded-full bg-signal px-5 py-3 text-paper"
                >
                  Play
                </PressLink>
                {/* the masthead's links, where the masthead has no room for them */}
                <nav aria-label="Elsewhere" className="flex items-center gap-3 sm:hidden">
                  <a href={PROFILE.socials.instagram} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                    Instagram
                  </a>
                  <span aria-hidden>·</span>
                  <a href={PROFILE.socials.linkedin} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                    LinkedIn
                  </a>
                </nav>
              </div>
            </Facts>
          </div>
        </div>
        {/* the chrome, blended: it inverts where the tear's paper passes under it, and follows the sway.
            No clip-path or z-index on this wrapper: either would isolate it and leave difference
            nothing to blend with. The playhead is painted apart, unblended: blended, the signal
            turns cyan over paper */}
        <div aria-hidden className="pointer-events-none mix-blend-difference">
          <LayerChrome playhead={false} />
        </div>
        <ChromePlayhead />
      </Layer>
    </section>
  )
}
