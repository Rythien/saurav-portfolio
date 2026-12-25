import { gsap } from 'gsap'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Layer from '../components/Layer'
import LayerChrome, { ChromePlayhead } from '../components/LayerChrome'
import { whenIntroLifted } from '../lib/intro'
import { DUR, EASE, HERO, TEAR, prefersReducedMotion } from '../lib/motion'
import { prepareTear, tornMask } from '../lib/tear'
import { IG } from '../media'
import { PROFILE } from '../profile'

/**
 * Hero: one screen, two full layers with an identical layout, stacked. DAY (paper) lies under NIGHT
 * (black); the night layer's top edge is torn, and the round handle on it drags the edge.
 *
 * MOVING IT IS TRANSFORMS ONLY: a wrapper carries the torn edge (a static mask image, lib/tear.ts)
 * and is translated to the tear; its child is translated back by the same amount, so night's content
 * stays put on the screen while the edge travels over it. Nothing is clipped or repainted per frame.
 *
 * The name sits at the same position in both layers, so the tear changes its colour where it crosses.
 * Chrome: the layer's own spine/wordmark copy is hidden and one copy runs in mix-blend-mode:
 * difference above both, so it follows the torn edge pixel by pixel.
 *
 *   >=lg  photo on the right (x 59-97%, y 10% down), name on the left, day's line top left, night's bottom left
 *   <lg   photo full width in the upper half, name across its lower edge; day's line under the name,
 *         night's at the bottom (under the tear at rest)
 *
 * Reduced motion: no dip and no easing; dragging still works.
 */
const FACE = {
  day: {
    line: 'Cyber Security Specialist by day, securing networks at CyberAgency Group.',
    linePos: 'top-[calc(52%+var(--name)*0.84+1rem)] lg:top-[calc(var(--header-h)+1.5rem)]',
    photo: IG.portraitBw,
    // where the face is, in each box's crop
    focus: 'object-[50%_20%] lg:object-[50%_50%]',
  },
  night: {
    line: 'Building cafe websites and playing guitar by night.',
    linePos: 'bottom-6 lg:bottom-8',
    photo: IG.guitarNeonRoomBw,
    focus: 'object-[62%_50%] lg:object-[68%_50%]',
  },
} as const

const LEFT = 'left-5 md:left-10 xl:left-14'

function Face({ side }: { side: keyof typeof FACE }) {
  const f = FACE[side]
  const Name = side === 'day' ? 'h1' : 'div'
  return (
    <div data-rise className="absolute inset-0 [--name:min(23vw,15svh)] lg:[--name:min(16.3vw,26svh)]">
      <img
        src={f.photo}
        alt=""
        draggable={false}
        className={`absolute left-0 top-header h-[calc(52%-var(--header-h))] w-full object-cover lg:left-[59%] lg:top-[10%] lg:h-[90%] lg:w-[38%] ${f.focus}`}
      />
      {/* below lg the name crosses the photo: an outline in the layer's own surface keeps it legible */}
      <Name
        id={side === 'day' ? 'hero-title' : undefined}
        aria-label={side === 'day' ? `${PROFILE.firstName} ${PROFILE.lastName}` : undefined}
        aria-hidden={side === 'day' ? undefined : true}
        className={`chapter-title absolute whitespace-nowrap top-[52%] -translate-y-1/2 text-ink [paint-order:stroke_fill] max-lg:[-webkit-text-stroke:6px_rgb(var(--paper))] lg:top-[30%] lg:translate-y-0 ${LEFT}`}
        style={{ fontSize: 'var(--name)', lineHeight: 0.84 }}
      >
        <span className="block">SAURAV</span>
        <span className="block text-[#E5370C]">SHRESTHA</span>
      </Name>
      <p className={`statement absolute max-w-[min(24rem,calc(100%-2.5rem))] text-[clamp(1.125rem,1.7vw,1.5rem)] leading-snug text-ink ${f.linePos} ${LEFT}`}>{f.line}</p>
    </div>
  )
}

type Mask = NonNullable<ReturnType<typeof tornMask>>

export default function HeroSection() {
  const stage = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const handle = useRef<HTMLDivElement>(null)
  const [mask, setMask] = useState<Mask | null>(null)
  const ridge = mask?.ridge ?? 0
  const ridgeRef = useRef(0)
  /** `at`: the tear as drawn; `to`: where it is heading */
  const tear = useRef({ at: HERO.rest as number, to: HERO.rest as number })
  const drag = useRef<{ y: number; from: number } | null>(null)
  const intro = useRef<gsap.core.Tween | null>(null)

  const paint = () => {
    const h = stage.current!.clientHeight
    const y = tear.current.at * h
    const top = y - ridgeRef.current
    wrap.current!.style.transform = `translate3d(0, ${top}px, 0)`
    inner.current!.style.transform = `translate3d(0, ${-top}px, 0)`
    handle.current!.style.transform = `translate3d(0, ${y}px, 0)`
    wrap.current!.dataset.split = String(Math.round(y))
  }

  const moveTo = (to: number, duration: number = DUR.quick) => {
    intro.current?.kill()
    const t = tear.current
    t.to = gsap.utils.clamp(HERO.min, HERO.max, to)
    const night = Math.round((1 - t.to) * 100)
    handle.current!.setAttribute('aria-valuenow', String(night))
    handle.current!.setAttribute('aria-valuetext', `Night ${night}%, day ${100 - night}%`)
    gsap.killTweensOf(t)
    if (prefersReducedMotion()) {
      t.at = t.to
      paint()
    } else gsap.to(t, { at: t.to, duration, ease: EASE.enter.gsap, onUpdate: paint })
  }

  useLayoutEffect(() => {
    ridgeRef.current = ridge
    paint()
    const ro = new ResizeObserver(paint)
    ro.observe(stage.current!)
    return () => ro.disconnect()
  }, [ridge])

  // the torn edge: the wipe's noise (rendered once, in a worker), thresholded into a mask image
  useEffect(() => {
    let live = true
    prepareTear(getComputedStyle(stage.current!).getPropertyValue('--paper')).then(() => {
      const m = tornMask(TEAR.heroZ, TEAR.heroRegion)
      if (live && m) setMask(m)
    })
    return () => {
      live = false
    }
  }, [])

  // the entrance: both layers fade up, then the tear dips once and returns
  useLayoutEffect(() => {
    const faces = stage.current!.querySelectorAll('[data-rise]')
    const t = tear.current
    const ctx = gsap.context(() => gsap.set(faces, { opacity: 0 }), stage)
    // outside the context's constructor: with the intro already seen this calls back at once
    const off = whenIntroLifted(() =>
      ctx.add(() => {
        gsap.to(faces, { opacity: 1, duration: DUR.grand, ease: EASE.enter.gsap })
        if (prefersReducedMotion()) return
        intro.current = gsap.to(t, {
          at: HERO.rest + HERO.dip,
          delay: DUR.grand,
          duration: DUR.standard,
          ease: EASE.state.gsap,
          yoyo: true,
          repeat: 1,
          onUpdate: paint,
        })
      }),
    )
    return () => {
      off()
      intro.current?.kill()
      ctx.revert()
    }
  }, [])

  // the night layer's own chrome copy is replaced by the blended one below
  useLayoutEffect(() => {
    const body = stage.current!.closest<HTMLElement>('[data-layer-body]')
    body?.style.setProperty('--chrome-clip', 'inset(0px 0px 100% 0px)')
    return () => {
      body?.style.removeProperty('--chrome-clip')
    }
  }, [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    intro.current?.kill()
    drag.current = { y: e.clientY, from: tear.current.at }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d) moveTo(d.from + (e.clientY - d.y) / stage.current!.clientHeight)
  }
  const onPointerEnd = () => {
    drag.current = null
  }
  // a slider whose value is how much night shows: up and right raise the tear
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = {
      ArrowUp: tear.current.to - HERO.step,
      ArrowRight: tear.current.to - HERO.step,
      ArrowDown: tear.current.to + HERO.step,
      ArrowLeft: tear.current.to + HERO.step,
      Home: HERO.max,
      End: HERO.min,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    moveTo(to)
  }

  return (
    <section id="home" aria-labelledby="hero-title" className="relative">
      <Layer as="div" surface="paper" still bodyClassName="h-[100svh] min-h-[34rem] overflow-clip">
        <div ref={stage} className="absolute inset-0">
          <Face side="day" />

          {/* NIGHT: translated to the tear, its content translated back. data-layer-exit: lib/wipe.ts */}
          <div
            ref={wrap}
            data-layer-exit=""
            data-surface="night"
            data-ground="0 0 0"
            className="absolute inset-x-0 top-0 will-change-transform"
            style={{
              height: `calc(100% + ${mask?.height ?? 0}px)`,
              ...(mask && {
                maskImage: `url(${mask.url}), linear-gradient(#000, #000)`,
                maskSize: `${mask.width}px ${mask.height}px, 100% calc(100% - ${mask.height - 1}px)`,
                maskPosition: `0 0, 0 ${mask.height - 1}px`,
                maskRepeat: 'repeat-x, no-repeat',
              }),
            }}
          >
            <div ref={inner} className="absolute inset-x-0 top-0 bg-paper will-change-transform" style={{ height: `calc(100% - ${mask?.height ?? 0}px)` }}>
              <Face side="night" />
            </div>
          </div>

          {/* no clip-path or z-index on this wrapper: either would isolate it from what it blends with */}
          <div aria-hidden data-surface="night" className="pointer-events-none mix-blend-difference">
            <LayerChrome playhead={false} />
          </div>
          <ChromePlayhead />

          {/* the handle, on the tear. Only it takes touch: a swipe anywhere else scrolls the page */}
          <div className="pointer-events-none absolute right-5 top-0 z-[2] h-0 lg:left-1/2 lg:right-auto">
            <div
              ref={handle}
              role="slider"
              tabIndex={0}
              aria-label="Divider between day and night"
              aria-orientation="vertical"
              aria-valuemin={Math.round((1 - HERO.max) * 100)}
              aria-valuemax={Math.round((1 - HERO.min) * 100)}
              aria-valuenow={Math.round((1 - HERO.rest) * 100)}
              aria-valuetext={`Night ${Math.round((1 - HERO.rest) * 100)}%, day ${Math.round(HERO.rest * 100)}%`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              onKeyDown={onKeyDown}
              className="pointer-events-auto absolute right-0 top-0 -mt-12 flex size-24 cursor-ns-resize touch-none select-none items-center justify-center rounded-full bg-[#E5370C] will-change-transform lg:-left-12 lg:right-auto"
            >
              <span className="label text-black">Drag</span>
            </div>
          </div>
        </div>
      </Layer>
    </section>
  )
}
