import TerminalCard from '../components/TerminalCard'
import { SectionHead } from '../components/Statement'
import { PROFILE } from '../profile'
import { ABOUT_IMAGE } from '../data'

/**
 * About. Every media block owns its grid cell; captions sit below images, never on them.
 * Heading is from aboutSecondary ("listen closely, find the signal in the noise").
 */
export default function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-heading" className="relative bg-paper py-24 md:py-36">
      <div data-skew className="page-pad mx-auto max-w-page">
        <SectionHead label="About" headingId="about-heading" heading="Listen closely, find the [signal]." />

        <div className="mt-12 grid gap-12 md:mt-16 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <figure className="min-w-0">
            <img
              src={ABOUT_IMAGE}
              alt={`${PROFILE.firstName} playing guitar under neon lights`}
              loading="lazy"
              className="aspect-[4/5] w-full rounded-2xl object-cover"
            />
            <figcaption className="label mt-3 text-ink">{PROFILE.socials.instagramHandle}</figcaption>
          </figure>

          <div className="flex min-w-0 flex-col gap-10">
            <p className="text-body-l font-medium text-ink">{PROFILE.aboutText}</p>
            <p className="max-w-[40rem] text-body text-ink-2">{PROFILE.aboutSecondary}</p>

            <TerminalCard
              lines={[
                { cmd: 'whoami', out: [`${PROFILE.firstName.toLowerCase()}: ${PROFILE.role} @ ${PROFILE.company}`] },
                { cmd: 'cat education.txt', out: PROFILE.education.map((e) => `${e.degree} · ${e.school}`) },
                { cmd: 'ls ./toolkit', out: ['Azure  VMware  Wireshark  Python  C#'] },
                { cmd: 'ls ./clients', out: ['Clayhouse Stanmore  Golden Temple House', 'Tom and Gerrys  Wild Flour Redfern'] },
                { cmd: './play --guitar --loud', out: ['riffing under neon LEDs…'] },
              ]}
            />

            <div>
              {/* the graduation photo now lives in chapter 01 (Education) */}

              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-4 border-t border-rule pt-6">
                {PROFILE.stats.map((s) => (
                  <div key={s.label} className="min-w-0">
                    <dt className="sr-only">{s.label}</dt>
                    <dd className="font-mono text-display-s font-medium tabular-nums text-ink">{s.value}</dd>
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
