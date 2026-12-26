import { gsap } from 'gsap'
import { inkL } from '../lib/ink'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef, useState } from 'react'
import LiveProjectButton from '../components/LiveProjectButton'
import { SectionHead } from '../components/Statement'
import { PROJECTS, type Project } from '../data'
import { DUR, EASE, SCROLL_FX, prefersReducedMotion } from '../lib/motion'

function ProjectCard({ project, total }: { project: Project; total: number }) {
  const title = project.name ?? project.placeholderTitle
  return (
    <article
      data-card
      aria-label={title}
      className={`grid h-full w-[var(--card-w)] shrink-0 gap-5 border border-rule bg-panel p-4 will-change-transform md:gap-8 md:p-7 ${
        project.images
          ? 'grid-rows-[minmax(0,38fr)_minmax(0,62fr)] md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] md:grid-rows-1'
          : 'grid-rows-1'
      }`}
    >
      {/* text: its own cell */}
      <div className="order-2 flex min-h-0 min-w-0 flex-col md:order-1">
        <div className="label flex flex-wrap items-center gap-x-4 gap-y-1 text-ink">
          <span className="tabular-nums">
            {project.number} / {String(total).padStart(2, '0')}
          </span>
          <span className="rounded-full border border-ink/25 px-2.5 py-0.5">{project.category}</span>
          {project.year && <span className="tabular-nums">{project.year}</span>}
        </div>
        <h3 className="statement mt-3 text-display-m leading-[0.98] text-ink md:mt-6" {...inkL(title)}>
          {title}
        </h3>
        <p className={`mt-3 text-body text-ink-2 md:mt-5 ${project.images ? '' : 'max-w-[60ch]'}`}>{project.description}</p>
        <ul className={`mt-5 flex-wrap gap-2 ${project.images ? 'hidden md:flex' : 'flex'}`}>
          {project.tags.map((t) => (
            <li key={t} className="label rounded-full border border-ink/20 px-3 py-1 text-ink">
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-4">
          <LiveProjectButton href={project.liveUrl} label={project.liveLabel} name={title} />
        </div>
      </div>

      {/* media: its own cell, never under text. No real images: no cell at all */}
      {project.images && (
        <div className="order-1 grid min-h-0 grid-cols-[1.4fr_1fr] grid-rows-2 gap-2 md:order-2 md:gap-3">
          <img
            src={project.images[0]}
            alt={`${title}: main view`}
            loading="lazy"
            className="row-span-2 h-full w-full object-cover"
          />
          <img src={project.images[1]} alt={`${title}: detail`} loading="lazy" className="h-full w-full object-cover" />
          <img src={project.images[2]} alt={`${title}: detail`} loading="lazy" className="h-full w-full object-cover" />
        </div>
      )}
    </article>
  )
}

/**
 * Work. The track pins and moves horizontally with scroll (linear mapping; Lenis
 * supplies the scroll curve). Each card scales SCROLL_FX.cardFrom → 1 as it centres.
 * Reduced motion: no pin, a vertical stack, each card a plain fade.
 */
export default function ProjectsSection() {
  const pinRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const [reduce] = useState(prefersReducedMotion)

  useLayoutEffect(() => {
    const pin = pinRef.current
    const track = trackRef.current
    if (!pin || !track) return
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-card]', track)

      if (reduce) {
        cards.forEach((c) => {
          gsap.set(c, { opacity: 0 })
          ScrollTrigger.create({
            trigger: c,
            start: SCROLL_FX.headingStart,
            once: true,
            onEnter: () => gsap.to(c, { opacity: 1, duration: DUR.standard, ease: EASE.state.gsap }),
          })
        })
        return
      }

      // quickSetter needs single properties: 'scale' is a shorthand and silently does nothing.
      const setScale = cards.map((c) => {
        const sx = gsap.quickSetter(c, 'scaleX')
        const sy = gsap.quickSetter(c, 'scaleY')
        return (v: number) => {
          sx(v)
          sy(v)
        }
      })
      const scaleCards = () => {
        // centre of the pinned container (it stops short of the wordmark gutter at ≥ xl)
        const pr = pin.getBoundingClientRect()
        const mid = pr.left + pr.width / 2
        cards.forEach((c, i) => {
          const r = c.getBoundingClientRect()
          const d = Math.abs(r.left + r.width / 2 - mid) / (r.width / (gsap.getProperty(c, 'scaleX') as number))
          setScale[i](1 - (1 - SCROLL_FX.cardFrom) * Math.min(d, 1))
        })
      }
      const distance = () => Math.max(0, track.scrollWidth - pin.clientWidth)

      gsap.to(track, {
        x: () => -distance(),
        ease: EASE.linear.gsap,
        scrollTrigger: {
          trigger: pin,
          pin: true,
          start: 'top top',
          end: () => `+=${distance()}`,
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: scaleCards,
          onRefresh: scaleCards,
        },
      })
      scaleCards()
    }, pin)
    return () => ctx.revert()
  }, [reduce])

  return (
    <section id="projects" aria-labelledby="work-heading" className="relative bg-paper pt-24 md:pt-36">
      <div data-skew className="page-pad mx-auto max-w-page">
        <SectionHead
         
          label="Selected work"
          headingId="work-heading"
          heading="Featured [projects]."
          aside="Websites for Sydney cafes & small businesses, cyber security by profession, guitar for the soul."
        />
      </div>

      <div
        ref={pinRef}
        className={
          reduce
            ? 'page-pad mx-auto max-w-page py-12'
            : 'relative h-[100svh] overflow-clip pb-6 pt-[calc(var(--header-h)+1.5rem)] [--card-w:86vw] md:[--card-w:76vw] lg:[--card-w:min(1120px,72vw)]'
        }
      >
        <div
          ref={trackRef}
          className={
            reduce
              ? 'flex flex-col gap-6 [--card-w:100%] [&>article]:h-[min(88svh,760px)]'
              : 'flex h-full w-max items-stretch gap-5 px-[calc((100%-var(--card-w))/2)] will-change-transform md:gap-8'
          }
        >
          {PROJECTS.map((p) => (
            <ProjectCard key={p.number} project={p} total={PROJECTS.length} />
          ))}
        </div>
      </div>
    </section>
  )
}
