import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useId, useLayoutEffect, useRef, type ElementType, type ReactNode } from 'react'
import { brushLoop, STRANDS } from '../lib/brush'
import { inkL } from '../lib/ink'
import { SCREEN, TEAR, prefersReducedMotion } from '../lib/motion'
import { BAND, filterFor, prepareTear, staticBand } from '../lib/tear'
import type { Photo } from '../photos'

/**
 * ALIGNED SCREENS: a headline and its photo sharing one screen. Four of them (01's opener, Education, About,
 * "Securing networks."), one grid (.screen-*, index.css; in a 1440 frame: text x 80-760, photo x 840-1360,
 * 520 × 624), so the photo is the same size in all four.
 *
 * ALIGNMENT is by INK, not by line box: the top of the first line's capitals meets the photo's top edge and the
 * last line's baseline its bottom edge (scripts/check-screens.cjs scans the pixels). The column is as tall as the
 * photo and spreads its blocks; fit() sizes the headline to the column's width, shrinks it if the column would
 * outgrow the photo, then trims the leading above the first line and below the last.
 * Below 1024: the photo first, 50svh, the text under it; nothing to trim.
 *
 * MOTION (SCREEN in motion.ts): once, by time, when 35% of the screen is uncovered: headline, photo, details.
 * Afterwards only the picture INSIDE the frame drifts; the frame never moves. Start states are set here, never in the
 * markup, and only with motion allowed: reduced motion, and a screen reader at any moment, get the finished screen.
 */
export type ScreenLine = string // one line of the headline; [brackets] mark the accent
type Entrance = 'tear' | 'tilt' | 'settle'

const WIDE = '(min-width: 1024px)'

/** Screens filling the view now: while there are any, every copy of the vertical wordmark is hidden. */
const showing = new Set<Element>()
function setShowing(el: Element, on: boolean) {
  if (on) showing.add(el)
  else showing.delete(el)
  document.querySelectorAll<HTMLElement>('.wordmark-on-rail').forEach((w) => (w.style.visibility = showing.size ? 'hidden' : ''))
}

const fonts = new Map<string, { cap: number; over: number }>()
/** An element's font, in em: its cap height, and how far a round capital (O, S) dips below the baseline. */
function metrics(el: Element) {
  const cs = getComputedStyle(el)
  const font = `${cs.fontWeight} 200px ${cs.fontFamily}`
  let r = fonts.get(font)
  if (r === undefined) {
    const g = document.createElement('canvas').getContext('2d')!
    g.font = font
    r = { cap: g.measureText('H').actualBoundingBoxAscent / 200, over: g.measureText('O').actualBoundingBoxDescent / 200 }
    // a fallback measured before the web font arrived must not stick
    if (document.fonts.status === 'loaded') fonts.set(font, r)
  }
  return r
}

/** An element's top inside `root`, px, to the subpixel (offsetTop rounds), less the entrance's own shift of a detail. */
function topIn(el: Element, root: Element) {
  const body = el.closest('[data-detail-body]')
  return el.getBoundingClientRect().top - root.getBoundingClientRect().top - (body ? Number(gsap.getProperty(body, 'y')) : 0)
}

function fit(col: HTMLElement, photo: HTMLElement) {
  const wide = matchMedia(WIDE).matches
  const first = col.firstElementChild as HTMLElement
  const last = col.lastElementChild as HTMLElement
  first.style.marginTop = last.style.marginBottom = ''

  // every headline block: its widest line spans the column
  const blocks = [...col.querySelectorAll<HTMLElement>('[data-screen-fit]')]
  for (const b of blocks) {
    b.style.fontSize = ''
    for (let pass = 0; pass < 2; pass++) {
      const widest = Math.max(...[...b.querySelectorAll<HTMLElement>('[data-rise]')].map((l) => l.offsetWidth))
      // the rem floor: text-only zoom still grows it (WCAG 1.4.4)
      b.style.fontSize = `max(2.25rem, ${((parseFloat(getComputedStyle(b).fontSize) * col.clientWidth * 0.995) / widest).toFixed(2)}px)`
    }
  }

  const trim = () => {
    first.style.marginTop = last.style.marginBottom = ''
    // round capitals overshoot both lines: half of it goes each side of the photo's edge
    const em = (b: HTMLElement) => parseFloat(getComputedStyle(b).fontSize)
    const a = col.querySelector<HTMLElement>('[data-base]')!
    const capTop = topIn(a, col) - (metrics(a.parentElement!).cap + metrics(a.parentElement!).over / 2) * em(a)
    first.style.marginTop = `${topIn(first, col) - capTop}px`
    const base = Math.max(...[...last.querySelectorAll<HTMLElement>('[data-base]')].map((b) => topIn(b, col) + (metrics(b.parentElement!).over / 2) * em(b)))
    last.style.marginBottom = `${base - topIn(last, col) - last.getBoundingClientRect().height}px`
  }
  if (wide) trim()

  // the last headline block gives way when the whole would not fit: beside the photo, the photo's height; below
  // it, what is left of the screen for the headline
  const main = blocks[blocks.length - 1]
  const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0
  const room = wide ? photo.offsetHeight : innerHeight - header - photo.offsetHeight - 56
  const used = () => (wide ? col.offsetHeight : topIn(main, col) + main.offsetHeight)
  for (let i = 0; i < 40 && used() > room + 0.5; i++) {
    main.style.fontSize = `max(2.25rem, ${(parseFloat(getComputedStyle(main).fontSize) * 0.98).toFixed(2)}px)`
    if (wide) trim()
  }
}

/** Baseline probe: an empty inline-block sits on the baseline of the line it ends. */
export const Base = () => <i data-base="" aria-hidden className="inline-block h-0 w-0" />

/** Headline lines, each in its own mask. `loop` draws the brush loop round the accent's line. */
export function Headline({ lines, as: Tag = 'p', id, register = 'statement', loop }: { lines: ScreenLine[]; as?: ElementType; id?: string; register?: 'statement' | 'chapter-title'; loop?: boolean }) {
  const mask = useId().replace(/\W/g, '')
  return (
    <Tag id={id} data-screen-fit="" className={`${register} ${register === 'statement' ? 'text-display-l' : 'text-chapter'} text-ink`}>
      {lines.map((line, i) => {
        const [, pre, accent, post] = line.match(/^([^[]*)(?:\[([^\]]*)\])?(.*)$/)!
        const looped = loop && accent
        return (
          <span key={line} className={`relative block ${looped ? 'mt-[0.2em]' : ''}`}>
            {/* the padding keeps a comma's tail inside the mask */}
            <span className="-mb-[0.14em] block overflow-clip pb-[0.14em]">
              <span data-rise="" className={`${register} inline-block whitespace-nowrap`} {...inkL(pre || accent || '')}>
                {pre}
                {accent && <span className="accent-word text-signal">{accent}</span>}
                {post}
              </span>
              <Base />
            </span>
            {i < lines.length - 1 && ' '}
            {looped && (
              <svg data-loop="" aria-hidden className="pointer-events-none absolute overflow-visible text-signal">
                {STRANDS.map((_, k) => (
                  <g key={k}>
                    <mask id={`${mask}-${k}`} maskUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%">
                      <path data-loop-draw="" pathLength={1} fill="none" stroke="#fff" strokeDasharray="1 1" />
                    </mask>
                    <path data-loop-shape="" fill="currentColor" mask={`url(#${mask}-${k})`} />
                  </g>
                ))}
              </svg>
            )}
          </span>
        )
      })}
    </Tag>
  )
}

/** Lays the loop round its word: a margin on every side, in em of the headline. */
function layLoop(svg: SVGSVGElement) {
  const line = svg.parentElement!
  const word = line.querySelector<HTMLElement>('[data-rise]')!
  const fs = parseFloat(getComputedStyle(word).fontSize)
  const base = topIn(line.querySelector<HTMLElement>('[data-base]')!, line)
  const cap = metrics(word).cap * fs
  const w = word.offsetWidth + 0.36 * fs
  const h = cap + 0.38 * fs
  Object.assign(svg.style, { left: `${-0.18 * fs}px`, top: `${base - cap - 0.19 * fs}px`, width: `${w}px`, height: `${h}px` })
  const draws = svg.querySelectorAll('[data-loop-draw]')
  const shapes = svg.querySelectorAll('[data-loop-shape]')
  STRANDS.forEach((s, k) => {
    const b = brushLoop(w, h, s)
    shapes[k].setAttribute('d', b.shape)
    draws[k].setAttribute('d', b.centre)
    draws[k].setAttribute('stroke-width', b.reveal.toFixed(1))
  })
}

type ScreenProps = {
  /** Names the screen for the check script. */
  name: string
  as?: ElementType
  id?: string
  labelledBy?: string
  photo: Photo
  /** object-position of the picture in its frame. */
  focus?: string
  entrance: Entrance
  /** Headline lines slide in from the left and right in turn, instead of rising. */
  slide?: boolean
  /** The screen scrolls in plainly instead of under a wipe (it is not first in its layer). */
  plain?: boolean
  children: ReactNode
}

export default function Screen({ name, as: Tag = 'section', id, labelledBy, photo, focus = '50% 50%', entrance, slide, plain, children }: ScreenProps) {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const one = <T extends Element>(s: string) => el.querySelector<T>(s)
    const col = one<HTMLElement>('[data-screen-text]')!
    const frame = one<HTMLElement>('[data-screen-photo]')!
    const loop = one<SVGSVGElement>('[data-loop]')

    const layout = () => {
      fit(col, frame)
      if (loop) layLoop(loop)
    }
    layout()
    let width = 0
    let height = 0
    const ro = new ResizeObserver(() => {
      if (col.clientWidth === width && frame.offsetHeight === height) return
      width = col.clientWidth
      height = frame.offsetHeight
      layout()
    })
    ro.observe(col)
    ro.observe(frame)
    let alive = true
    document.fonts.ready.then(() => alive && layout())

    const reduce = prefersReducedMotion()
    const ctx = gsap.context(() => {
      ScrollTrigger.create({ trigger: el, start: 'top 65%', end: 'bottom 35%', onToggle: (self) => setShowing(el, self.isActive) })
      if (reduce) return

      // the picture drifts inside the frame; it is taller than the frame by more than it travels
      gsap.fromTo(
        one('[data-screen-drift]'),
        { yPercent: -SCREEN.drift },
        { yPercent: SCREEN.drift, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } },
      )

      const { at, line, photo: shot } = SCREEN
      const tl = gsap.timeline({ paused: true })
      // 1. the headline
      const rises = gsap.utils.toArray<HTMLElement>('[data-rise]', el)
      rises.forEach((r, i) => {
        const from = slide ? { x: () => (i % 2 ? r.parentElement!.offsetWidth : -r.offsetWidth * 1.05) } : { yPercent: 125 }
        tl.fromTo(r, from, { ...(slide ? { x: 0 } : { yPercent: 0 }), duration: line.duration, ease: line.ease }, i * line.stagger)
      })
      // 2. the photo
      const img = one('[data-screen-img]')
      if (entrance === 'tilt') {
        const tilt = one('[data-screen-tilt]')
        tl.fromTo(tilt, { y: SCREEN.rise, rotation: SCREEN.tilt }, { y: 0, rotation: 0, duration: shot.duration, ease: shot.ease }, at.photo)
        tl.fromTo(tilt, { opacity: 0 }, { opacity: 1, duration: SCREEN.fade, ease: 'none' }, at.photo)
      } else {
        tl.fromTo(img, { scale: SCREEN.scale[entrance] }, { scale: 1, duration: shot.duration, ease: entrance === 'tear' ? SCREEN.tear.ease : shot.ease }, at.photo)
        if (entrance === 'settle') tl.fromTo(img, { opacity: 0 }, { opacity: 1, duration: SCREEN.fade, ease: 'none' }, at.photo)
      }
      if (entrance === 'tear') {
        // a cover in the surface's colour, torn along its bottom edge, lifts off the photo
        const cover = one<HTMLElement>('[data-screen-cover]')!
        gsap.set(cover, { display: 'block' })
        tl.fromTo(
          cover,
          { y: 0 },
          { y: () => -(frame.offsetHeight + BAND + 4), duration: shot.duration, ease: SCREEN.tear.ease, onComplete: () => void gsap.set(cover, { display: 'none' }) },
          at.photo,
        )
      }
      // 3. the details
      gsap.utils.toArray<HTMLElement>('[data-detail]', el).forEach((d, i) => {
        const t = at.details + i * SCREEN.detail.stagger
        const rule = d.querySelector('[data-divider]')
        if (rule) tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: SCREEN.detail.duration, ease: SCREEN.detail.ease }, t)
        tl.fromTo(
          d.querySelector('[data-detail-body]'),
          { y: SCREEN.detail.rise, opacity: 0 },
          { y: 0, opacity: 1, duration: SCREEN.detail.duration, ease: SCREEN.detail.ease },
          t + (rule ? SCREEN.detail.lag : 0),
        )
      })
      if (loop) {
        // hidden until it starts: a dash at its zero length can still leave a dot
        tl.fromTo(loop, { opacity: 0 }, { opacity: 1, duration: 0.01 }, at.details)
        loop.querySelectorAll('[data-loop-draw]').forEach((p, k) => {
          tl.fromTo(p, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: SCREEN.loop.duration, ease: SCREEN.loop.ease }, at.details + k * SCREEN.loop.stagger)
        })
      }
      const count = one<HTMLElement>('[data-count]')
      if (count) {
        const final = count.dataset.final!
        const n = { v: 0 }
        const show = () => (count.textContent = n.v < 1000 ? String(Math.round(n.v)) : n.v >= Number(count.dataset.count) ? final : `${(n.v / 1000).toFixed(1)}K`)
        show()
        tl.fromTo(n, { v: 0 }, { v: Number(count.dataset.count), duration: SCREEN.loop.duration, ease: SCREEN.loop.ease, onUpdate: show, onComplete: () => void (count.textContent = final) }, at.details)
      }
      // every start state applied now, before the first paint; no events, or the cover's onComplete would remove it
      tl.progress(1, true).progress(0, true)

      ScrollTrigger.create({ trigger: el, start: plain ? SCREEN.startPlain : SCREEN.start, once: true, onEnter: () => tl.play() })
    }, el)

    // the cover's torn edge, once the noise exists (without it the edge is straight)
    if (entrance === 'tear' && !reduce) {
      const channels = getComputedStyle(el).getPropertyValue('--paper')
      prepareTear(channels).then(() => {
        const band = one<HTMLElement>('[data-screen-tear]')
        const torn = alive && staticBand(SCREEN.tear.z, TEAR.textRegion)
        if (!band || !torn) return
        Object.assign(band.style, {
          top: `calc(100% - ${Math.ceil(torn.full)}px)`,
          backgroundImage: torn.image,
          backgroundPosition: torn.position,
          filter: filterFor(channels),
        })
      })
    }
    return () => {
      alive = false
      ro.disconnect()
      ctx.revert()
      setShowing(el, false)
    }
  }, [entrance, slide, plain])

  return (
    <Tag ref={root} id={id} aria-labelledby={labelledBy} data-screen={name} className="screen">
      <div className="screen-frame">
        <div className="screen-grid">
          <div className="screen-photo" data-screen-photo="">
            <div data-screen-tilt="" className="relative h-full w-full overflow-clip">
              <div data-screen-drift="" className="absolute inset-x-0 -top-[4%] h-[108%]">
                <img
                  data-screen-img=""
                  src={photo.src}
                  alt={photo.alt}
                  width={photo.w}
                  height={photo.h}
                  decoding="async"
                  draggable={false}
                  className="block h-full w-full object-cover"
                  style={{ objectPosition: focus }}
                />
              </div>
              {entrance === 'tear' && (
                <div data-screen-cover="" aria-hidden className="absolute -inset-0.5 hidden bg-paper will-change-transform">
                  <div
                    data-screen-tear=""
                    className="absolute inset-x-0 -scale-y-100"
                    style={{
                      height: BAND,
                      backgroundSize: `100% 100%, ${TEAR.tile[0]}px ${TEAR.tile[1]}px`,
                      backgroundRepeat: 'no-repeat, repeat',
                      backgroundBlendMode: 'screen, normal',
                    }}
                  />
                </div>
              )}
            </div>
          </div>
          <div className="screen-text" data-screen-text="">
            {children}
          </div>
        </div>
      </div>
    </Tag>
  )
}
