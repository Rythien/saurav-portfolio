import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Fragment, useLayoutEffect, useRef, type ElementType } from 'react'
import { DUR, EASE, SCROLL_FX, STAGGER, prefersReducedMotion } from '../lib/motion'
import { inkL } from '../lib/ink'

type StatementProps = {
  /** Text with exactly one [accent] word, e.g. "Featured [projects]." */
  text: string
  as?: ElementType
  id?: string
  className?: string
  /** Reveal word by word when the heading reaches 75% of the viewport. */
  reveal?: boolean
}

/**
 * A statement heading: the content voice (Archivo normal width, 800, caps), one mono accent word.
 * Reveal: each word rises out of its own mask, staggered, once, at SCROLL_FX.headingStart.
 * Reduced motion: a plain fade.
 */
export default function Statement({ text, as: Tag = 'h2', id, className, reveal = true }: StatementProps) {
  const ref = useRef<HTMLElement>(null)
  const words = text.split(' ')

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !reveal) return
    const ctx = gsap.context(() => {
      const targets = el.querySelectorAll('[data-word]')
      const reduce = prefersReducedMotion()
      gsap.set(reduce ? el : targets, reduce ? { opacity: 0 } : { yPercent: 110 })
      ScrollTrigger.create({
        trigger: el,
        start: SCROLL_FX.headingStart,
        once: true,
        onEnter: () =>
          reduce
            ? gsap.to(el, { opacity: 1, duration: DUR.standard, ease: EASE.state.gsap })
            : gsap.to(targets, {
                yPercent: 0,
                duration: DUR.grand,
                ease: EASE.enter.gsap,
                stagger: STAGGER.standard,
              }),
      })
    }, el)
    return () => ctx.revert()
  }, [reveal, text])

  return (
    <Tag ref={ref} id={id} className={`statement ${className ?? ''}`} {...inkL(text)}>
      {words.map((w, i) => {
        const m = w.match(/^(.*)\[(.+)\](.*)$/)
        const inner = m ? (
          <>
            {m[1]}
            <span className="accent-word text-signal">{m[2]}</span>
            {m[3]}
          </>
        ) : (
          w
        )
        return (
          <Fragment key={i}>
            <span className="inline-block overflow-clip pb-[0.06em] align-bottom">
              <span data-word className="inline-block">
                {inner}
              </span>
            </span>
            {i < words.length - 1 && ' '}
          </Fragment>
        )
      })}
    </Tag>
  )
}

/** Section opener: mono label, statement heading, optional aside. Sections carry no numbers: chapters own 01-04. */
export function SectionHead({
  label,
  heading,
  headingId,
  aside,
}: {
  label: string
  heading: string
  headingId: string
  aside?: string
}) {
  return (
    <div className="grid gap-6 border-b border-rule pb-8 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-end md:gap-10 md:pb-12">
      <div className="min-w-0">
        <p className="label mb-5 flex items-center gap-3 text-ink md:mb-7">
          <span aria-hidden className="h-2 w-2 rounded-full bg-signal" />
          {label}
        </p>
        <Statement id={headingId} text={heading} className="text-display-m text-ink" />
      </div>
      {aside && <p className="text-body-l text-ink-2">{aside}</p>}
    </div>
  )
}
