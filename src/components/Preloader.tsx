import { gsap } from 'gsap'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { liftIntro } from '../lib/intro'
import { DUR, EASE, LOADER, PRELOADER, TEAR, ms, prefersReducedMotion } from '../lib/motion'
import { scrollState } from '../lib/scroll'
import { prepareTear, tornMask } from '../lib/tear'
import { IG } from '../media'
import { PROFILE } from '../profile'

function seenThisSession() {
  try {
    return sessionStorage.getItem(PRELOADER.storageKey) === '1'
  } catch {
    return false
  }
}
function markSeen() {
  try {
    sessionStorage.setItem(PRELOADER.storageKey, '1')
  } catch {
    /* storage blocked: the gate just shows again next load */
  }
}

/** The page behind the gate: not focusable or clickable while the gate is up. */
const setPageInert = (on: boolean) =>
  document.querySelectorAll<HTMLElement>('main, header, footer').forEach((el) => (on ? el.setAttribute('inert', '') : el.removeAttribute('inert')))

/** The two layers share one layout; only the words, the photo and the surface differ. */
const FACE = {
  day: {
    line: 'Cyber Security Specialist by day, securing networks at CyberAgency Group.',
    linePos: 'top-[calc(52%+var(--name)*0.84+1rem)] lg:top-10 max-w-[min(24rem,calc(100%-2.5rem))]',
    photo: IG.portraitBw,
    // where the face is, in each box's crop
    focus: 'object-[50%_20%] lg:object-[50%_50%]',
  },
  night: {
    line: 'Building cafe websites and playing guitar by night.',
    // short of the Enter button on a phone
    linePos: 'bottom-6 lg:bottom-8 max-w-[min(24rem,calc(100%-10rem))]',
    photo: IG.guitarNeonRoomBw,
    focus: 'object-[62%_50%] lg:object-[68%_50%]',
  },
} as const

const LEFT = 'left-5 md:left-10 xl:left-14'

/** Nothing waits for a photo: it fades in once decoded. */
const reveal = (img: HTMLImageElement | null) => {
  const show = () => img && (img.style.opacity = '1')
  img?.decode().then(show, show)
}

function Face({ side }: { side: keyof typeof FACE }) {
  const f = FACE[side]
  return (
    <div className="absolute inset-0 [--name:min(23vw,15svh)] lg:[--name:min(16.3vw,26svh)]">
      <img
        ref={reveal}
        src={f.photo}
        alt=""
        draggable={false}
        className={`absolute left-0 top-0 h-[52%] w-full object-cover opacity-0 transition-opacity duration-standard lg:left-[59%] lg:top-[10%] lg:h-[90%] lg:w-[38%] ${f.focus}`}
      />
      {/* below lg the name crosses the photo: an outline in the layer's own surface keeps it legible */}
      <p
        aria-hidden={side === 'day' ? undefined : true}
        className={`chapter-title absolute top-[52%] -translate-y-1/2 whitespace-nowrap text-ink [paint-order:stroke_fill] max-lg:[-webkit-text-stroke:6px_rgb(var(--paper))] lg:top-[30%] lg:translate-y-0 ${LEFT}`}
        style={{ fontSize: 'var(--name)', lineHeight: 0.84 }}
      >
        <span className="block">SAURAV</span>
        <span className="block text-[#E5370C]">SHRESTHA</span>
      </p>
      <p className={`statement absolute text-[clamp(1.125rem,1.7vw,1.5rem)] leading-snug text-ink ${f.linePos} ${LEFT}`}>{f.line}</p>
    </div>
  )
}

type Mask = NonNullable<ReturnType<typeof tornMask>>

/**
 * THE LOADING SCREEN: two full layers with an identical layout, stacked. DAY (paper) lies under NIGHT
 * (black); the night layer's top edge is torn, and the round handle on it drags the edge. Dragged above
 * LOADER.enterAt, night fills the screen and the veil lifts to the hero; released short of it, the tear
 * eases back. First visit per session only; the page is already rendered underneath.
 *
 * MOVING IT IS TRANSFORMS ONLY: a wrapper carries the torn edge (a static mask image, lib/tear.ts)
 * and is translated to the tear; its child is translated back by the same amount, so night's content
 * stays put on the screen while the edge travels over it.
 *
 * It can never trap anyone:
 *  - ENTER is focused on arrival (keyboard-reachable without a single Tab);
 *  - Enter, Space, Escape, a click on ENTER, or any wheel/touch scroll attempt lifts it (a touch drag
 *    on the handle is not one);
 *  - it lifts by itself after PRELOADER.autoLift seconds, on a plain timer, whatever the animation
 *    loop is doing. The timer is held while the handle is dragged and restarts on release.
 * Reduced motion: no dip and no easing, dragging still works, and it lifts as a plain fade.
 */
export default function Preloader() {
  const [show, setShow] = useState(() => !seenThisSession())
  const veilRef = useRef<HTMLDivElement>(null)
  const enterRef = useRef<HTMLButtonElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const handle = useRef<HTMLDivElement>(null)
  const lifting = useRef(false)
  const entering = useRef(false)
  const timer = useRef(0)
  const [mask, setMask] = useState<Mask | null>(null)
  const ridge = useRef(0)
  /** `at`: the tear as drawn; `to`: where it is heading */
  const tear = useRef({ at: LOADER.rest as number, to: LOADER.rest as number })
  const drag = useRef<{ y: number; from: number } | null>(null)
  const dip = useRef<gsap.core.Tween | null>(null)

  const lift = useCallback(() => {
    if (lifting.current) return
    lifting.current = true
    window.clearTimeout(timer.current)
    markSeen()
    setPageInert(false)
    scrollState.lenis?.start()
    const veil = veilRef.current
    const done = () => setShow(false)
    if (!veil) return done()
    liftIntro() // the hero reveal runs while the gate lifts
    if (prefersReducedMotion()) gsap.to(veil, { opacity: 0, duration: DUR.quick, ease: EASE.state.gsap, onComplete: done })
    else gsap.to(veil, { yPercent: -100, duration: DUR.standard, ease: EASE.state.gsap, onComplete: done })
    // the gate is never the thing holding the page: if the tween stalls, the timer removes it
    window.setTimeout(done, ms(DUR.standard + DUR.quick))
  }, [])

  const hold = useCallback(() => window.clearTimeout(timer.current), [])
  const arm = useCallback(() => {
    window.clearTimeout(timer.current)
    if (!lifting.current && !entering.current) timer.current = window.setTimeout(lift, ms(PRELOADER.autoLift))
  }, [lift])

  const paint = () => {
    if (!veilRef.current || !wrap.current) return
    const y = tear.current.at * veilRef.current.clientHeight
    const top = y - ridge.current
    wrap.current.style.transform = `translate3d(0, ${top}px, 0)`
    inner.current!.style.transform = `translate3d(0, ${-top}px, 0)`
    handle.current!.style.transform = `translate3d(0, ${y}px, 0)`
  }

  /** Night fills the screen (the whole torn edge goes off the top), then the veil lifts. */
  const enter = () => {
    if (entering.current || lifting.current) return
    entering.current = true
    drag.current = null
    hold()
    dip.current?.kill()
    const t = tear.current
    gsap.killTweensOf(t)
    if (prefersReducedMotion()) return lift()
    const off = mask ? (mask.height - ridge.current) / veilRef.current!.clientHeight : 0
    gsap.to(t, { at: -off, duration: DUR.standard, ease: EASE.state.gsap, onUpdate: paint, onComplete: lift })
    window.setTimeout(lift, ms(DUR.standard + DUR.quick))
  }

  const moveTo = (to: number, duration: number = DUR.quick) => {
    if (entering.current || lifting.current) return
    dip.current?.kill()
    const t = tear.current
    t.to = gsap.utils.clamp(LOADER.min, LOADER.max, to)
    const night = Math.round((1 - t.to) * 100)
    handle.current!.setAttribute('aria-valuenow', String(night))
    handle.current!.setAttribute('aria-valuetext', `Night ${night}%, day ${100 - night}%`)
    if (t.to < LOADER.enterAt) return enter()
    gsap.killTweensOf(t)
    if (prefersReducedMotion()) {
      t.at = t.to
      paint()
    } else gsap.to(t, { at: t.to, duration, ease: EASE.enter.gsap, onUpdate: paint })
  }

  // arrival: ENTER focused, the page behind made inert, the dip
  useLayoutEffect(() => {
    if (!show) {
      liftIntro()
      return
    }
    setPageInert(true)
    scrollState.lenis?.stop()
    enterRef.current?.focus({ preventScroll: true })
    const t = tear.current
    if (!prefersReducedMotion())
      dip.current = gsap.to(t, { at: LOADER.rest + LOADER.dip, delay: DUR.grand, duration: DUR.standard, ease: EASE.state.gsap, yoyo: true, repeat: 1, onUpdate: paint })
    return () => {
      dip.current?.kill()
      gsap.killTweensOf(t)
      setPageInert(false)
    }
  }, [show])

  // the torn edge: the wipe's noise (rendered once, in a worker), thresholded into a mask image
  useEffect(() => {
    if (!show) return
    let live = true
    prepareTear(getComputedStyle(veilRef.current!).getPropertyValue('--paper')).then(() => {
      const m = tornMask(LOADER.tearZ, TEAR.heroRegion)
      if (live && m) setMask(m)
    })
    return () => {
      live = false
    }
  }, [show])

  useLayoutEffect(() => {
    if (!show) return
    ridge.current = mask?.ridge ?? 0
    paint()
    const ro = new ResizeObserver(paint)
    ro.observe(veilRef.current!)
    return () => ro.disconnect()
  }, [show, mask])

  // ways out: keys, scroll attempts, and the timer
  useEffect(() => {
    if (!show) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        lift()
      }
    }
    const onScrollAttempt = (e: Event) => {
      if (e.type === 'touchmove' && (e.target as Element).closest('[data-handle]')) return
      lift()
    }
    arm()
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onScrollAttempt, { passive: true })
    window.addEventListener('touchmove', onScrollAttempt, { passive: true })
    return () => {
      hold()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onScrollAttempt)
      window.removeEventListener('touchmove', onScrollAttempt)
    }
  }, [show, lift, arm, hold])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    hold()
    dip.current?.kill()
    drag.current = { y: e.clientY, from: tear.current.at }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d) moveTo(d.from + (e.clientY - d.y) / veilRef.current!.clientHeight)
  }
  const onPointerEnd = () => {
    if (!drag.current) return
    drag.current = null
    moveTo(LOADER.rest, DUR.standard)
    arm()
  }
  // a slider whose value is how much night shows: up and right raise the tear
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = {
      ArrowUp: tear.current.to - LOADER.step,
      ArrowRight: tear.current.to - LOADER.step,
      ArrowDown: tear.current.to + LOADER.step,
      ArrowLeft: tear.current.to + LOADER.step,
      Home: LOADER.max,
      End: LOADER.min,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    arm()
    moveTo(to)
  }

  if (!show) return null
  return (
    <div
      ref={veilRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${PROFILE.firstName} ${PROFILE.lastName}, by day and by night`}
      data-surface="paper"
      className="fixed inset-0 z-veil overflow-hidden bg-paper text-ink"
    >
      <Face side="day" />

      {/* NIGHT: translated to the tear, its content translated back */}
      <div
        ref={wrap}
        data-surface="night"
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

      {/* the handle, on the tear */}
      <div className="pointer-events-none absolute right-5 top-0 z-[2] h-0 lg:left-1/2 lg:right-auto">
        <div
          ref={handle}
          data-handle=""
          role="slider"
          tabIndex={0}
          aria-label="Divider between day and night. Drag up to enter the site"
          aria-orientation="vertical"
          aria-valuemin={Math.round((1 - LOADER.max) * 100)}
          aria-valuemax={Math.round((1 - LOADER.min) * 100)}
          aria-valuenow={Math.round((1 - LOADER.rest) * 100)}
          aria-valuetext={`Night ${Math.round((1 - LOADER.rest) * 100)}%, day ${Math.round(LOADER.rest * 100)}%`}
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

      <button ref={enterRef} type="button" onClick={lift} className="group absolute bottom-6 right-5 z-[3] rounded-full lg:bottom-8 lg:right-10">
        <span className="visual label inline-flex rounded-full border border-white bg-black px-7 py-3 text-white">Enter</span>
        <span aria-hidden className="hit" />
      </button>
    </div>
  )
}
