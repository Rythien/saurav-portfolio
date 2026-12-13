import type { CSSProperties } from 'react'
import { SectionHead } from '../components/Statement'
import { PROFILE } from '../profile'
import { ABOUT_IMAGE } from '../data'
import { mountWidth } from '../components/Chip'

/**
 * About. Every media block owns its grid cell; captions sit below images, never on them.
 * Heading is from aboutSecondary ("listen closely, find the signal in the noise").
 */
export default function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-heading" className="relative bg-paper py-24 md:py-36">
      <div data-skew className="page-pad mx-auto max-w-page">
        <SectionHead label="About" headingId="about-heading" heading="Listen closely, find the [signal]." />

        <div className="mt-12 grid gap-12 md:mt-16 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-16">
          {/* chip-sized, in a mount (components/Chip.tsx): one plate per chapter, the rest are chips */}
          <figure
            className="min-w-0 [--w:var(--w-sm)] lg:[--w:var(--w-lg)]"
            style={{ '--w-sm': mountWidth(0.18), '--w-lg': '18vw' } as CSSProperties}
          >
            <div data-mount="" className="mount w-[var(--w)]">
              <img
                src={ABOUT_IMAGE}
                alt={`${PROFILE.firstName} playing guitar under neon lights`}
                loading="lazy"
                className="block aspect-[4/5] w-full object-cover"
              />
            </div>
            <figcaption className="label mt-3 text-ink">{PROFILE.socials.instagramHandle}</figcaption>
          </figure>

          <div className="flex min-w-0 flex-col gap-10">
            <p className="text-body-l font-medium text-ink">{PROFILE.aboutText}</p>
            <p className="max-w-[40rem] text-body text-ink-2">{PROFILE.aboutSecondary}</p>

            <div>
              {/* the graduation photo now lives in chapter 01 (Education) */}

              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-4 border-t border-rule pt-6">
                {PROFILE.stats.map((s) => (
                  <div key={s.label} className="min-w-0">
                    <dt className="sr-only">{s.label}</dt>
                    <dd className="font-mono text-display-m font-medium tabular-nums text-ink">{s.value}</dd>
                    <dd className="label mt-2 normal-case text-ink-2">{s.label}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
