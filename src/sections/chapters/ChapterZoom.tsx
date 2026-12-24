import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef } from 'react'
import badge from '../../assets/chapters/badge-02.svg?raw'
import { CHAPTERS, type ChapterIndex } from '../../lib/chapters'
import { prefersReducedMotion } from '../../lib/motion'

/**
 * A chapter opener as a ZOOM: the finished badge artwork (assets/chapters/badge-02.svg, inlined untouched so its
 * groups can move) in a pinned screen, scaled up with the scroll until its red disc fills the screen and only
 * the red is left. Then the pin lets go and the body follows.
 *
 * ONE scale, on the promoted wrapper, exponential in pin progress (max^p): zoom is perceived as a ratio. It is
 * LAID OUT at its largest size and scaled DOWN. Inside it the artwork's groups move with the same progress:
 * the digits part, the title comes in between them and the rings and flicks turn, all done by 0.45: after that
 * nothing inside the SVG changes, only the wrapper's scale. The end fade is a red cover OVER the wrapper.
 *
 * Reduced motion: no pin, no animation: the badge in a normal block, digits apart and title showing.
 */
const ZOOM = {
  /** Visual scale at the end of the pin (1 at the start). */
  max: 28,
  /** Pin length, in viewports of scroll. */
  length: 2,
  /** The badge is redrawn each time its scale has grown or shrunk by this factor. */
  redraw: 1.5,
  /** SVG width at scale 1: a share of a landscape screen's width; on portrait, the larger of the two shares. */
  width: 0.115,
  portrait: { ofHeight: 0.115, ofWidth: 0.33, split: 200 },
  /** How far each digit, with its lobe, travels on landscape: viewBox units. */
  split: 290,
  splitAt: [0.15, 0.45],
  titleAt: [0.3, 0.45],
  titleFrom: 0.85,
  /** The red cover's fade. */
  coverAt: [0.85, 1],
  /** Degrees, turned over turnAt. */
  turnAt: [0, 0.45],
  rings: 25,
  flicks: -18,
  /** Reduced motion: the SVG's width, px. */
  still: 640,
}

const ramp = (p: number, [from, to]: number[]) => gsap.utils.clamp(0, 1, (p - from) / (to - from))

export default function ChapterZoom({ index, id }: { index: ChapterIndex; id: string }) {
  const c = CHAPTERS[index]
  const pinRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<HTMLDivElement>(null)
  const coverRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const pin = pinRef.current!
    const zoom = zoomRef.current!
    const cover = coverRef.current!
    let split = ZOOM.split
    const reduce = prefersReducedMotion()
    const groups = (...ids: string[]) => ids.map((g) => zoom.querySelector<SVGGElement>(`#${g}`)!)
    const left = groups('num-left', 'lobe-left')
    const right = groups('num-right', 'lobe-right')
    const [rings, flicks, title] = groups('rings', 'flicks', 'title')
    let progress = 0

    // will-change keeps the wrapper on the compositor, which then STRETCHES the bitmap it first drew: the badge,
    // drawn at 1/30, was mush by a tenth of the way in. So the bitmap is redrawn in steps (every time the
    // scale has moved by ZOOM.redraw, and once when the scroll stops): drop will-change for one frame.
    let drawnAt = 1
    let settle = 0
    const redraw = (at: number) => {
      drawnAt = at
      zoom.style.willChange = 'auto'
      requestAnimationFrame(() => requestAnimationFrame(() => (zoom.style.willChange = 'transform')))
    }

    // writes only what has changed: past 0.45 the SVG must not be touched at all
    const set = (el: Element, name: string, value: string) => {
      if (el.getAttribute(name) !== value) el.setAttribute(name, value)
    }
    // the artwork's state at pin progress p
    const pose = (p: number) => {
      const x = split * ramp(p, ZOOM.splitAt)
      for (const el of left) set(el, 'transform', `translate(${-x} 0)`)
      for (const el of right) set(el, 'transform', `translate(${x} 0)`)
      const t = ramp(p, ZOOM.titleAt)
      set(title, 'transform', `translate(500 500) scale(${ZOOM.titleFrom + (1 - ZOOM.titleFrom) * t}) translate(-500 -500)`)
      set(title, 'opacity', String(t))
      const turn = ramp(p, ZOOM.turnAt)
      set(rings, 'transform', `rotate(${ZOOM.rings * turn} 500 500)`)
      set(flicks, 'transform', `rotate(${ZOOM.flicks * turn} 500 500)`)
    }

    const draw = () => {
      if (reduce) return
      const at = Math.pow(ZOOM.max, progress)
      zoom.style.transform = `scale(${at / ZOOM.max})`
      if (at > drawnAt * ZOOM.redraw || at < drawnAt / ZOOM.redraw) redraw(at)
      clearTimeout(settle)
      settle = window.setTimeout(() => at !== drawnAt && redraw(at), 140)
      pose(progress)
      const covered = String(ramp(progress, ZOOM.coverAt))
      if (cover.style.opacity !== covered) cover.style.opacity = covered
    }

    // the badge at its NATURAL (largest) size
    const size = () => {
      const vw = document.documentElement.clientWidth
      const vh = window.innerHeight
      const portrait = vh > vw
      split = portrait ? ZOOM.portrait.split : ZOOM.split
      if (reduce) {
        const w = Math.min(ZOOM.still, vw * 0.9)
        zoom.style.setProperty('--w', `${w}px`)
        pin.style.height = `${w + 96}px`
        pose(ZOOM.titleAt[1])
        rings.removeAttribute('transform')
        flicks.removeAttribute('transform')
        return
      }
      const w = portrait ? Math.max(ZOOM.portrait.ofHeight * vh, ZOOM.portrait.ofWidth * vw) : ZOOM.width * vw
      zoom.style.setProperty('--w', `${w * ZOOM.max}px`)
      topRef.current!.style.top = `calc(50% - ${w / 2}px)`
      draw()
    }
    size()
    ScrollTrigger.addEventListener('refreshInit', size)

    const trigger = reduce
      ? null
      : ScrollTrigger.create({
          trigger: pin,
          pin: true,
          start: 'top top',
          end: () => `+=${window.innerHeight * ZOOM.length}`,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            progress = self.progress
            draw()
          },
          onRefresh: (self) => {
            progress = self.progress
            draw()
          },
        })

    return () => {
      clearTimeout(settle)
      ScrollTrigger.removeEventListener('refreshInit', size)
      trigger?.kill()
    }
  }, [])

  return (
    <div className="relative">
      {/* the chapter's anchor and heading, OUTSIDE the pin (a pinned anchor moves to the pin's end once passed);
          set so a jump here rests the pinned screen at the top: progress 0 */}
      <h2 id={id} data-anchor className="sr-only !absolute left-0 top-[calc(var(--header-h)+48px)]">
        {c.n} {c.name}
      </h2>
      {/* full width: the layer body keeps a right gutter for the wordmark, the field must not */}
      {/* (the margin is on a parent: pinning overwrites the pinned element's own) */}
      <div className="mr-[calc(var(--gutter-r)*-1)]">
        <div ref={pinRef} data-zoom-pin className="relative z-[2] h-[100svh] overflow-clip">
          {/* the resting badge's top: what the wipe keeps under its front (lib/wipe.ts) */}
          <div ref={topRef} data-wipe-title aria-hidden className="absolute left-0 top-1/2 h-0 w-0" />
          {/* a point at the screen's centre; the badge hangs around it, so it scales about its own centre */}
          <div ref={zoomRef} data-zoom aria-hidden className="absolute left-1/2 top-1/2 h-0 w-0 origin-top-left will-change-transform">
            <div
              className="absolute left-0 top-0 w-[var(--w)] -translate-x-1/2 -translate-y-1/2 [&>svg]:block [&>svg]:w-full [&>svg]:overflow-visible"
              dangerouslySetInnerHTML={{ __html: badge }}
            />
          </div>
          <div ref={coverRef} data-zoom-cover aria-hidden className="absolute inset-0 bg-signal opacity-0 will-change-[opacity]" />
        </div>
      </div>
    </div>
  )
}
