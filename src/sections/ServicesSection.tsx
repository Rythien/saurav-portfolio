import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Cloud, CodeXml, Coffee, Guitar, ShieldCheck } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { SectionHead } from '../components/Statement'
import { DUR, EASE, SCROLL_FX, STAGGER, prefersReducedMotion } from '../lib/motion'
import { PROFILE } from '../profile'

const SERVICES = [
  {
    icon: ShieldCheck,
    title: 'Cyber Security',
    desc: 'Network security, monitoring and digital forensics: finding the signal in the noise with tools like Wireshark.',
  },
  {
    icon: Cloud,
    title: 'Cloud & Infrastructure',
    desc: 'Hands-on with Azure and VMware environments, keeping infrastructure hardened, observable and reliable.',
  },
  {
    icon: Coffee,
    title: 'Cafe & Small-Business Websites',
    desc: 'Menus, product showcases and online presence for local cafes and small businesses, with responsive sites that make it easy to find you and get in touch.',
  },
  {
    icon: CodeXml,
    title: 'Development',
    desc: 'Python and C# for automation and tooling, plus front-end web development, including this site.',
  },
  {
    icon: Guitar,
    title: 'Guitar & Music',
    desc: 'Riffs, covers and late-night sessions. Music is where the quiet side gets loud.',
  },
]

/**
 * Services. The list hangs off a left rule; rows wipe in from it, staggered, at 75%.
 * Hover (fine pointers): the hovered row lifts, its siblings drop to 40% (.rule-list in index.css).
 * Reduced motion: a plain fade.
 */
export default function ServicesSection() {
  const listRef = useRef<HTMLUListElement>(null)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const ctx = gsap.context(() => {
      const rows = list.querySelectorAll(':scope > li')
      const reduce = prefersReducedMotion()
      const from = reduce ? { opacity: 0 } : { x: -32, clipPath: 'inset(0% 100% 0% 0%)' }
      gsap.set(rows, from)
      ScrollTrigger.create({
        trigger: list,
        start: SCROLL_FX.headingStart,
        once: true,
        onEnter: () =>
          gsap.to(rows, {
            ...(reduce ? { opacity: 1, ease: EASE.state.gsap } : { x: 0, clipPath: 'inset(0% 0% 0% 0%)', ease: EASE.enter.gsap }),
            duration: reduce ? DUR.standard : DUR.grand,
            stagger: STAGGER.standard,
            // hand transform/opacity back to CSS so the hover lift/dim can run
            clearProps: 'transform,clipPath,opacity',
          }),
      })
    }, list)
    return () => ctx.revert()
  }, [])

  return (
    <section id="services" aria-labelledby="services-heading" className="relative bg-paper py-24 md:py-36">
      <div data-skew className="page-pad mx-auto max-w-page">
        <SectionHead
          index="02"
          label="Services"
          headingId="services-heading"
          heading="What I [do]."
          aside="Protect what matters, build what people use, and make some noise along the way."
        />

        <ul ref={listRef} className="rule-list mt-12 overflow-x-clip border-l-2 border-ink md:mt-16">
          {SERVICES.map(({ icon: Icon, title, desc }, i) => (
            <li
              key={title}
              className="grid gap-x-8 gap-y-3 border-b border-rule py-7 pl-5 md:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1.2fr)] md:items-baseline md:py-9 md:pl-8"
            >
              <span className="label text-ink">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="statement flex items-center gap-3 text-display-xs text-ink">
                <Icon aria-hidden className="h-6 w-6 shrink-0" strokeWidth={1.75} />
                {title}
              </h3>
              <p className="text-body text-ink-2">{desc}</p>
            </li>
          ))}
        </ul>

        <div className="mt-14">
          <p className="label mb-4 text-ink">Toolkit</p>
          <ul className="flex flex-wrap gap-2">
            {PROFILE.skills.map((s) => (
              <li key={s} className="label rounded-full border border-ink/25 px-3.5 py-1.5 text-ink">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
