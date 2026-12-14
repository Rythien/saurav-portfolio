import { SectionHead } from '../components/Statement'
import { PROFILE } from '../profile'

/**
 * About: text only. Its photo was p05, which is chapter 03's plate (one job per photo).
 * Heading is from aboutSecondary ("listen closely, find the signal in the noise").
 */
export default function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-heading" className="relative bg-paper py-24 md:py-36">
      <div data-skew className="page-pad mx-auto max-w-page">
        <SectionHead label="About" headingId="about-heading" heading="Listen closely, find the [signal]." />

        {/* no photo: p05 (the neon room) is chapter 03's plate, and a photo does one job (photos.ts) */}
        <div className="mt-12 md:mt-16">
          <div className="flex min-w-0 max-w-[68rem] flex-col gap-10">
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
