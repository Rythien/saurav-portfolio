import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef } from 'react'
import { registerFit } from '../lib/fit'
import ContactButton from '../components/ContactButton'
import SocialLinks from '../components/SocialLinks'
import { DUR, EASE, SCROLL_FX, prefersReducedMotion } from '../lib/motion'
import { PROFILE } from '../profile'

/**
 * Contact. The statement scales SCROLL_FX.contactFrom → 1 at 75% viewport; its accent
 * word arrives SCROLL_FX.accentLag later. Reduced motion: a plain fade.
 * No public email yet, so the button opens LinkedIn (CONTACT_HREF).
 */
export default function ContactSection() {
  const ref = useRef<HTMLHeadingElement>(null)

  // fitted to the measure (lib/fit.ts), like every statement
  useLayoutEffect(() => registerFit(ref.current!), [])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ctx = gsap.context(() => {
      const accent = el.querySelector('[data-accent]')
      const reduce = prefersReducedMotion()
      if (reduce) {
        gsap.set(el, { opacity: 0 })
      } else {
        gsap.set(el, { scale: SCROLL_FX.contactFrom, opacity: 0, transformOrigin: '50% 100%' })
        gsap.set(accent, { yPercent: 100, opacity: 0 })
      }
      ScrollTrigger.create({
        trigger: el,
        start: SCROLL_FX.headingStart,
        once: true,
        onEnter: () => {
          if (reduce) {
            gsap.to(el, { opacity: 1, duration: DUR.standard, ease: EASE.state.gsap })
            return
          }
          gsap
            .timeline({ defaults: { ease: EASE.enter.gsap } })
            .to(el, { scale: 1, opacity: 1, duration: DUR.grand }, 0)
            .to(accent, { yPercent: 0, opacity: 1, duration: DUR.standard }, SCROLL_FX.accentLag)
        },
      })
    }, el)
    return () => ctx.revert()
  }, [])

  return (
    <section id="contact" aria-labelledby="contact-heading" className="relative overflow-clip bg-paper py-28 md:py-44">
      <div data-skew className="page-pad mx-auto flex max-w-page flex-col items-center text-center">
        <p className="label mb-8 flex items-center gap-3 text-ink">
          <span aria-hidden className="h-2 w-2 rounded-full bg-signal" />
          Contact
        </p>
        {/* VERBATIM, his words: the end of PROFILE.aboutSecondary ("… make it hit."). Centred: no optical hang */}
        <h2 ref={ref} id="contact-heading" data-fit="" className="statement text-display-l text-ink [text-wrap:balance]">
          Make it{' '}
          <span className="inline-block overflow-clip align-bottom">
            <span data-accent className="accent-word inline-block text-signal">
              hit
            </span>
          </span>
          .
        </h2>
        <p className="mt-8 max-w-[30rem] text-body-l text-ink-2">
          Based in {PROFILE.location}. Reach {PROFILE.firstName} on LinkedIn or Instagram.
        </p>
        <div className="mt-10 flex flex-col items-center gap-6">
          <ContactButton label="Contact me" variant="ember" />
          <SocialLinks />
        </div>
      </div>
    </section>
  )
}
