import { GraduationCap } from 'lucide-react'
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
        <SectionHead index="01" label="About" headingId="about-heading" heading="Listen closely, find the [signal]." />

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

            <div className="grid items-end gap-8 sm:grid-cols-[auto_minmax(0,1fr)]">
              <figure className="w-44 rotate-[-3deg] rounded-lg border border-rule bg-panel p-2 pb-3">
                <img
                  src={PROFILE.graduationPhoto}
                  alt={`${PROFILE.firstName} at his Kaplan Business School graduation`}
                  loading="lazy"
                  className="aspect-[4/5] w-full rounded object-cover"
                />
                <figcaption className="label mt-2 flex items-center justify-center gap-1.5 text-ink">
                  <GraduationCap size={16} aria-hidden />
                  M.IT · Kaplan
                </figcaption>
              </figure>

              <dl className="grid grid-cols-3 gap-4 border-t border-rule pt-6">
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
