import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef } from 'react'
import { CHAPTERS, type ChapterIndex } from '../../lib/chapters'
import { prefersReducedMotion } from '../../lib/motion'

/**
 * A chapter opener as a ZOOM: a hand-drawn loop, filled signal red, on the paper surface, scaling up with the
 * scroll until it is past the viewport. Its growing fill IS the colour change: nothing fades. The chapter's two
 * digits sit on the ring, left and right, and are carried out of the screen with it; the chapter's name sits
 * inside, in paper, and ends as the dominant type.
 *
 * ONE transform: scale on the wrapper, EXPONENTIAL in pin progress (start · (end/start)^p). Zoom is perceived
 * as a ratio: a linear scale reads as slowing down. The ring, digits and name are children with no tween of
 * their own. Everything is LAID OUT at the largest size and scaled DOWN, so type is never blown up from a small
 * bitmap. The ring is one SVG path, built once.
 *
 * Reduced motion: no pin, no scale: a red block with the number and name on it.
 */
const ZOOM = {
  /** Visual scale at the start and end of the pin. */
  start: 1,
  end: 28,
  /** Pin length, in viewports of scroll. */
  length: 1.75,
  /** The ring's diameter at rest, px, and as a share of a narrow viewport. */
  ring: 260,
  ringVw: 0.62,
}

/** The SVG's half-width in path units (the loop's radius is 500; the rest is room for its overshoot and stroke). */
const BOX = 580

/**
 * The marker loop, built once. One hand: a slightly uneven radius, traced from just before twelve o'clock for
 * 440 degrees, so it runs past where it started. The LINE is that whole stroke; the FILL is the first turn
 * without the pen's landing and follow-through, so paper shows between the two ends where the loop closes.
 */
const radius = (a: number) => 500 * (1 + 0.022 * Math.sin(2 * a + 1) + 0.016 * Math.sin(3 * a + 4) + 0.008 * Math.sin(5 * a))

/** A smooth path (Catmull-Rom, as cubics) through the loop from -105 degrees over `sweep`, radius nudged by `off`. */
function loop(sweep: number, off: (turned: number) => number) {
  const count = Math.round(sweep / 8)
  const p = Array.from({ length: count + 1 }, (_, i) => {
    const turned = (sweep * i) / count
    const a = ((turned - 105) * Math.PI) / 180
    const r = radius(a) * (1 + off(turned))
    return [r * Math.cos(a), r * Math.sin(a) * 0.975]
  })
  const n = (v: number) => v.toFixed(1)
  return p.slice(1).reduce((d, to, i) => {
    const [p0, p1, p3] = [p[Math.max(0, i - 1)], p[i], p[Math.min(count, i + 2)]]
    const c1 = [p1[0] + (to[0] - p0[0]) / 6, p1[1] + (to[1] - p0[1]) / 6]
    const c2 = [to[0] - (p3[0] - p1[0]) / 6, to[1] - (p3[1] - p1[1]) / 6]
    return `${d}C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(to[0])} ${n(to[1])}`
  }, `M${n(p[0][0])} ${n(p[0][1])}`)
}

const FILL = `${loop(360, () => 0)}Z`
// the pen lands a little outside, settles onto the circle, and leaves further outside still
const LINE = loop(440, (t) => 0.06 * Math.max(0, 1 - t / 70) ** 2 + 0.13 * Math.max(0, (t - 310) / 130) ** 1.4)

export default function ChapterZoom({ index, id }: { index: ChapterIndex; id: string }) {
  const c = CHAPTERS[index]
  const pinRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<HTMLDivElement>(null)
  const reduce = prefersReducedMotion()
  const words = c.name.split(' ')

  useLayoutEffect(() => {
    if (reduce) return
    const pin = pinRef.current!
    const zoom = zoomRef.current!
    let progress = 0

    // will-change keeps the wrapper on the compositor, which STRETCHES the bitmap it first drew. So it is
    // redrawn once the scroll stops, by dropping will-change for a frame. Not during the scroll: each redraw
    // there cost a 50-70 ms frame.
    let drawnAt = ZOOM.start
    let settle = 0
    const redraw = (at: number) => {
      drawnAt = at
      zoom.style.willChange = 'auto'
      requestAnimationFrame(() => requestAnimationFrame(() => (zoom.style.willChange = 'transform')))
    }

    const draw = () => {
      const at = ZOOM.start * Math.pow(ZOOM.end / ZOOM.start, progress)
      zoom.style.transform = `scale(${at / ZOOM.end})`
      clearTimeout(settle)
      settle = window.setTimeout(() => at !== drawnAt && redraw(at), 140)
    }

    // the badge at its LARGEST size: everything on it is a share of the ring's diameter there, --d
    const size = () => {
      const vw = document.documentElement.clientWidth
      zoom.style.setProperty('--d', `${Math.min(ZOOM.ring, vw * ZOOM.ringVw) * ZOOM.end}px`)
      draw()
    }
    size()
    ScrollTrigger.addEventListener('refreshInit', size)

    const update = (self: ScrollTrigger) => {
      progress = self.progress
      draw()
    }
    const trigger = ScrollTrigger.create({
      trigger: pin,
      pin: true,
      start: 'top top',
      end: () => `+=${window.innerHeight * ZOOM.length}`,
      invalidateOnRefresh: true,
      onUpdate: update,
      onRefresh: update,
    })

    return () => {
      clearTimeout(settle)
      ScrollTrigger.removeEventListener('refreshInit', size)
      trigger.kill()
    }
  }, [reduce])

  // the chapter's anchor and heading, OUTSIDE the pin (a pinned anchor moves to the pin's end once passed);
  // set so a jump here rests the pinned screen at the top: progress 0
  const heading = (
    <h2 id={id} data-anchor className="sr-only !absolute left-0 top-[calc(var(--header-h)+48px)]">
      {c.n} {c.name}
    </h2>
  )

  if (reduce)
    return (
      // stops short of the wordmark's gutter: a band across it would cut the name in two
      <div className="relative">
        {heading}
        <div aria-hidden className="relative z-[2] bg-signal py-28 text-paper md:py-40">
          <p className="chapter-title page-pad mx-auto max-w-page text-chapter">
            <span className="tabular-nums">{c.n}</span> {c.name}
          </p>
        </div>
      </div>
    )

  return (
    <div className="relative">
      {heading}
      {/* full width: the layer body keeps a right gutter for the wordmark, the fill must not */}
      {/* (the margin is on a parent: pinning overwrites the pinned element's own) */}
      <div className="mr-[calc(var(--gutter-r)*-1)]">
        <div ref={pinRef} data-zoom-pin className="relative z-[2] h-[100svh] overflow-clip">
          {/* the resting badge's top: what the wipe keeps under its front (lib/wipe.ts) */}
          <div
            data-wipe-title
            aria-hidden
            className="absolute left-0 h-0 w-0"
            style={{ top: `calc(50% - min(${(ZOOM.ring / 2) * 1.08}px, ${ZOOM.ringVw * 54}vw))` }}
          />
          {/* a point at the screen's centre; the badge hangs around it, so it scales about the name */}
          <div ref={zoomRef} data-zoom aria-hidden className="absolute left-1/2 top-1/2 h-0 w-0 origin-top-left will-change-transform">
            <svg
              viewBox={`${-BOX} ${-BOX} ${2 * BOX} ${2 * BOX}`}
              className="absolute left-0 top-0 max-w-none -translate-x-1/2 -translate-y-1/2 fill-signal stroke-signal"
              style={{ width: `calc(var(--d) * ${BOX / 500})`, height: `calc(var(--d) * ${BOX / 500})` }}
            >
              <path d={FILL} stroke="none" />
              <path d={LINE} fill="none" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {[...c.n].map((digit, i) => (
              <p
                key={i}
                className="chapter-title absolute top-0 -translate-x-1/2 -translate-y-1/2 text-[length:calc(var(--d)*0.3)] leading-none text-ink"
                style={{ left: `calc(var(--d) * ${i ? 0.5 : -0.5})` }}
              >
                {digit}
              </p>
            ))}
            <p className="chapter-title absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-center text-[length:calc(var(--d)*0.13)] leading-[0.82] text-paper">
              {words.map((w) => (
                <span key={w} className="block">
                  {w}
                </span>
              ))}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
