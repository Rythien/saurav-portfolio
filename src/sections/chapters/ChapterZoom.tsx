import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef } from 'react'
import { CHAPTERS, type ChapterIndex } from '../../lib/chapters'
import { prefersReducedMotion } from '../../lib/motion'

/**
 * A chapter opener as a ZOOM: a round badge (number, the chapter's statement, the name) in a pinned
 * screen that scales up with the scroll until the statement fills it and the ring is long gone, while the
 * surface crossfades paper → red inside the zoom. Then the pin lets go and the body follows.
 *
 * ONE transform: scale on the wrapper, linear in pin progress, from 1 to ZOOM.max. The ring and the words
 * are its children and have no tween of their own. The badge is LAID OUT at its largest size and scaled
 * DOWN, so progress 1 is scale(1) and the type is never rasterised small and blown up.
 *
 * Beside the transform, two compositor-only writes: the red field's opacity, and the accent word's colour,
 * which is two stacked copies (signal is the red surface's own colour, so it would vanish there).
 *
 * Reduced motion: no pin, no scale animation, no crossfade: the badge at a readable size in a normal block.
 */
const ZOOM = {
  /** Visual scale at the end of the pin (1 at the start). */
  max: 30,
  /** The scale at which the statement spans FILL of the viewport width. */
  fillAt: 20,
  fill: 0.92,
  /** Pin length, in viewports of scroll. */
  length: 2,
  /** The badge is redrawn each time its scale has grown or shrunk by this factor. */
  redraw: 1.5,
  /** Progress over which the surface turns red. */
  fade: [0.35, 0.7],
  /** Ring diameter at rest, px, and as a share of a narrow viewport. */
  ring: 260,
  ringVw: 0.66,
  /** Reduced motion: the badge's diameter. */
  still: 560,
}

export default function ChapterZoom({ index, id, statement }: { index: ChapterIndex; id: string; statement: string }) {
  const c = CHAPTERS[index]
  const pinRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLDivElement>(null)
  // "Securing [networks]." → one line per word, the bracketed one accented
  const lines = statement.split(' ').map((w) => w.match(/^([^[]*)(?:\[([^\]]*)\])?(.*)$/)!.slice(1))

  useLayoutEffect(() => {
    const pin = pinRef.current!
    const zoom = zoomRef.current!
    const field = fieldRef.current!
    const reduce = prefersReducedMotion()
    const text = zoom.querySelector<HTMLElement>('[data-zoom-statement]')!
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

    const draw = () => {
      if (reduce) return
      const at = 1 + (ZOOM.max - 1) * progress
      zoom.style.transform = `scale(${at / ZOOM.max})`
      if (at > drawnAt * ZOOM.redraw || at < drawnAt / ZOOM.redraw) redraw(at)
      clearTimeout(settle)
      settle = window.setTimeout(() => at !== drawnAt && redraw(at), 140)
      field.style.opacity = String(gsap.utils.clamp(0, 1, (progress - ZOOM.fade[0]) / (ZOOM.fade[1] - ZOOM.fade[0])))
      const onRed = progress >= ZOOM.fade[1]
      for (const el of zoom.querySelectorAll<HTMLElement>('[data-accent]'))
        el.style.opacity = (el.dataset.accent === 'red') === onRed ? '1' : '0'
    }

    // the badge at its NATURAL (largest) size: everything on it is a share of the ring's diameter, --d
    const size = () => {
      const vw = document.documentElement.clientWidth
      const d = Math.min(ZOOM.ring, vw * ZOOM.ringVw) * ZOOM.max
      zoom.style.setProperty('--d', `${d}px`)
      // the statement's own size: whatever makes its longest line FILL the viewport at scale fillAt
      text.style.fontSize = '100px'
      const widest = Math.max(...[...text.children].map((l) => (l as HTMLElement).offsetWidth))
      text.style.fontSize = `${(100 * ZOOM.fill * vw * (ZOOM.max / ZOOM.fillAt)) / widest}px`
      if (reduce) {
        const k = Math.min(ZOOM.still, vw * 0.9) / d
        zoom.style.transform = `scale(${k})`
        pin.style.height = `${d * k + 160}px`
      }
      draw()
    }
    size()
    let alive = true
    document.fonts?.ready.then(() => alive && size())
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
      alive = false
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
          <div data-wipe-title aria-hidden className="absolute left-0 h-0 w-0" style={{ top: `calc(50% - min(${ZOOM.ring / 2}px, ${ZOOM.ringVw * 50}vw))` }} />
          <div ref={fieldRef} data-surface="red" aria-hidden className="absolute inset-0 bg-paper opacity-0 will-change-[opacity]" />
          {/* a point at the screen's centre; the badge hangs around it, so it scales about the statement */}
          <div
            ref={zoomRef}
            data-zoom
            aria-hidden
            className="absolute left-1/2 top-1/2 h-0 w-0 origin-top-left text-ink will-change-transform"
          >
            <div
              className="absolute left-0 top-0 h-[var(--d)] w-[var(--d)] -translate-x-1/2 -translate-y-1/2 rounded-full border-ink"
              style={{ borderWidth: 'calc(var(--d) / 110)' }}
            />
            <p className="chapter-title absolute left-0 top-[calc(var(--d)*-0.25)] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[length:calc(var(--d)*0.27)] leading-none tabular-nums">
              {c.n}
            </p>
            <p
              data-zoom-statement
              className="statement absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-center leading-[0.9]"
            >
              {lines.map(([pre, accent, post]) => (
                <span key={pre + accent} className="mx-auto block w-max">
                  {pre}
                  {accent && (
                    <span className="relative inline-block">
                      <span data-accent="paper" className="text-signal will-change-[opacity]">
                        {accent}
                      </span>
                      <span
                        data-accent="red"
                        data-surface="red"
                        className="absolute left-0 top-0 text-signal opacity-0 will-change-[opacity]"
                      >
                        {accent}
                      </span>
                    </span>
                  )}
                  {post}
                </span>
              ))}
            </p>
            <p className="chapter-title absolute left-0 top-[calc(var(--d)*0.27)] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[length:calc(var(--d)*0.12)] leading-none">
              {c.name}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
