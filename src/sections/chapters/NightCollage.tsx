import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef } from 'react'
import loop from '../../assets/collage/night-loop.svg'
import splat from '../../assets/collage/night-splat.webp'
import taped from '../../assets/collage/night-taped.webp'
import torn from '../../assets/collage/night-torn.webp'
import { inkL } from '../../lib/ink'
import { COLLAGE, prefersReducedMotion } from '../../lib/motion'
import { registerDrift } from '../../lib/parallax'

/**
 * Chapter 03's opener: a photo collage on paper (his photos, finished artwork in assets/collage/: black and
 * white, edges and frame baked in, so nothing here filters or clips them). The overlaps are the design.
 *
 * Every moving piece is three boxes: a static one that places it, [data-drift] for the slow parallax
 * (lib/parallax.ts) and [data-in] for the entrance, so the two never write to the same element. The entrance
 * plays once, by time, after every image has decoded. Transform and opacity only.
 *
 * Reduced motion: the final layout, nothing moves.
 *
 * "In view" is measured on what can be SEEN: the chapter's wipe covers this section until its top is half way
 * up the screen, so COLLAGE.start is the point where that much has been uncovered, not merely scrolled in.
 */
export default function NightCollage({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const root = ref.current!
    const one = (name: string) => root.querySelector<HTMLElement>(`[data-in="${name}"]`)!
    const drifts = [...root.querySelectorAll<HTMLElement>('[data-drift]')].map((el) =>
      registerDrift(el.parentElement!, el, Number(el.dataset.drift)),
    )
    let alive = true
    const ctx = gsap.context(() => {
      const c = COLLAGE
      gsap.set(one('torn'), { y: c.rise, scale: c.tornScale, rotation: c.tornTurn, opacity: 0 })
      gsap.set([one('by'), one('night')], { yPercent: c.maskFrom })
      gsap.set(one('splat'), { scale: c.splatScale, opacity: 0 })
      gsap.set(one('loop'), { rotation: c.loopTurn, opacity: 0 })
      gsap.set(one('taped'), { y: -c.drop, opacity: 0 })
    }, root)

    const play = () => {
      const c = COLLAGE
      const to = { duration: c.duration, ease: c.ease }
      const tl = gsap.timeline()
      const at = (step: number) => step * c.step
      tl.to(one('torn'), { ...to, y: 0, scale: 1, rotation: 0, opacity: 1 }, at(0))
        .to(one('by'), { ...to, yPercent: 0 }, at(1))
        .to(one('night'), { ...to, yPercent: 0 }, at(2))
        .to(one('splat'), { ...to, scale: 1, opacity: 1 }, at(3))
        .to(one('loop'), { ...to, rotation: 0, opacity: 1 }, at(4))
        .to(one('taped'), { duration: c.duration, ease: c.settle, y: 0 }, at(5))
        .to(one('taped'), { duration: c.fade, opacity: 1 }, at(5))
    }

    const images = [...root.querySelectorAll('img')]
    Promise.all(images.map((i) => i.decode().catch(() => {}))).then(() => {
      if (!alive) return
      ctx.add(() => {
        ScrollTrigger.create({ trigger: root, start: COLLAGE.start, once: true, onEnter: play })
      })
    })

    return () => {
      alive = false
      ctx.revert()
      for (const off of drifts) off()
    }
  }, [])

  const picture = (src: string, w: number, h: number, className: string) => (
    <img src={src} alt="" width={w} height={h} decoding="async" draggable={false} className={`block ${className}`} />
  )

  return (
    <div
      ref={ref}
      data-collage
      className="relative flex flex-col overflow-x-clip pb-16 pt-28 [--title:min(38vw,20rem)] lg:block lg:h-[100svh] lg:min-h-[36rem] lg:p-0 lg:[--title:min(22.2vw,39.5svh)]"
    >
      <div className="page-pad pointer-events-none relative z-[3] lg:absolute lg:left-0 lg:top-1/2 lg:-translate-y-1/2">
        <p className="label mb-3 text-ink">03</p>
        <h2 id={id} data-anchor className="chapter-title pointer-events-auto text-[length:var(--title)] leading-[0.8] tracking-[-0.02em] text-ink" {...inkL('By')}>
          <span className="-m-[0.1em] block w-max overflow-clip p-[0.1em]">
            <span data-in="by" className="block">
              By
            </span>
          </span>
          <span className="-m-[0.1em] block w-max overflow-clip p-[0.1em]">
            <span data-in="night" className="block text-signal [-webkit-text-stroke:16px_rgb(var(--paper))] [paint-order:stroke_fill]">
              Night
            </span>
          </span>
        </h2>
      </div>

      <div className="pointer-events-none relative z-[1] mx-auto mt-[calc(var(--title)*-0.2)] w-[90%] lg:absolute lg:left-[42%] lg:top-[10%] lg:mt-0 lg:h-[82%] lg:w-[38%]">
        <div data-drift={COLLAGE.rates.torn} className="h-full w-full">
          <div data-in="torn" className="h-full w-full">
            {picture(torn, 780, 990, 'h-auto w-full -rotate-3 lg:h-full lg:object-contain')}
          </div>
        </div>
      </div>

      {/* side by side below 1024; from 1024 each takes its own corner */}
      <div className="pointer-events-none mt-10 grid grid-cols-2 items-center gap-x-2 px-3 lg:contents">
        <div className="relative z-[1] mx-auto aspect-square w-[72%] lg:absolute lg:right-[4%] lg:top-[16%] lg:w-[22%]">
          <div data-drift={COLLAGE.rates.splat} className="relative h-full w-full">
            <div data-in="splat" className="h-full w-full">
              {picture(splat, 600, 600, 'h-full w-full')}
            </div>
            {/* the loop: 30% of the section round a 22% photo */}
            <div className="absolute left-1/2 top-1/2 w-[136%] -translate-x-1/2 -translate-y-1/2">
              <div data-in="loop">{picture(loop, 1000, 1000, 'h-auto w-full')}</div>
            </div>
          </div>
        </div>

        <div className="relative z-[2] lg:absolute lg:bottom-[5%] lg:right-[2%] lg:w-[28%]">
          <div data-drift={COLLAGE.rates.taped}>
            <div data-in="taped">{picture(taped, 808, 572, 'h-auto w-full -rotate-6')}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
