import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Fragment, useLayoutEffect, useRef, type ElementType } from 'react'
import { DUR, EASE, SCROLL_FX, STAGGER, prefersReducedMotion } from '../lib/motion'
import { inkL } from '../lib/ink'
import { registerFit } from '../lib/fit'

type StatementProps = {
  /** Text with exactly one [accent], a word or a phrase: "Featured [projects]." or "… and [find out]." */
  text: string
  as?: ElementType
  id?: string
  className?: string
  /** Reveal word by word when the heading reaches 75% of the viewport. */
  reveal?: boolean
  /** Size to the measure (lib/fit.ts): the longest line spans the column. The statement steps only. */
  fit?: boolean
}

/**
 * Split on spaces, each word as [before, accent, after]. The accent may span words ("[find out]"):
 * every word inside the brackets is accented on its own, so each still rises from its own mask.
 */
function accentWords(text: string): [string, string, string][] {
  let open = false
  return text.split(' ').map((w) => {
    if (open) {
      const e = w.indexOf(']')
      if (e < 0) return ['', w, '']
      open = false
      return ['', w.slice(0, e), w.slice(e + 1)]
    }
    const b = w.indexOf('[')
    if (b < 0) return [w, '', '']
    const e = w.indexOf(']', b)
    if (e < 0) {
      open = true
      return [w.slice(0, b), w.slice(b + 1), '']
    }
    return [w.slice(0, b), w.slice(b + 1, e), w.slice(e + 1)]
  })
}

/** Word indices, grouped: a multi-word accent is one group, kept on one line (never "find / out."). */
function groups(words: [string, string, string][]): number[][] {
  const out: number[][] = []
  words.forEach(([pre, acc], i) => {
    const prev = words[i - 1]
    if (prev && acc && !pre && prev[1] && !prev[2]) out[out.length - 1].push(i)
    else out.push([i])
  })
  return out
}

/**
 * A statement heading: the content voice (Archivo wdth 80 / 800, caps), one accent word in signal colour.
 * Reveal: each word rises out of its own mask, staggered, once, at SCROLL_FX.headingStart.
 * Reduced motion: a plain fade.
 */
export default function Statement({ text, as: Tag = 'h2', id, className, reveal = true, fit = false }: StatementProps) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => (fit ? registerFit(ref.current!) : undefined), [fit, text])
  const words = accentWords(text)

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
    <Tag ref={ref} id={id} data-fit={fit ? '' : undefined} className={`statement ${fit ? '[text-wrap:balance] ' : ''}${className ?? ''}`} {...inkL(text)}>
      {groups(words).map((g, gi, all) => {
        const masks = g.map((i, k) => {
          const [pre, acc, post] = words[i]
          const inner = acc ? (
            <>
              {pre}
              <span className="accent-word text-signal">{acc}</span>
              {post}
            </>
          ) : (
            pre
          )
          return (
            <Fragment key={i}>
              <span className="inline-block overflow-clip pb-[0.06em] align-bottom">
                <span data-word className="inline-block">
                  {inner}
                </span>
              </span>
              {k < g.length - 1 && ' '}
            </Fragment>
          )
        })
        return (
          <Fragment key={gi}>
            {g.length > 1 ? <span className="whitespace-nowrap">{masks}</span> : masks}
            {gi < all.length - 1 && ' '}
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
  // two columns from lg only: at md the statement (display-l) would break words beside a 22rem aside.
  // The aside is capped at 36% of the row: at default 22rem is narrower; under 200% text-only zoom 22rem
  // would take 704 px at 1440 and squeeze the statement into a sixth of the page
  return (
    <div className="grid gap-6 border-b border-rule pb-8 md:pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,min(22rem,36%))] lg:items-end lg:gap-10">
      <div className="min-w-0">
        <p className="label mb-5 flex items-center gap-3 text-ink md:mb-7">
          <span aria-hidden className="h-2 w-2 rounded-full bg-signal" />
          {label}
        </p>
        <Statement id={headingId} text={heading} fit className="text-display-l text-ink" />
      </div>
      {aside && <p className="text-body-l text-ink-2">{aside}</p>}
    </div>
  )
}
