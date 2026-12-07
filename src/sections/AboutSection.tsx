import { motion } from 'framer-motion'
import { GraduationCap } from 'lucide-react'
import TerminalCard from '../components/TerminalCard'
import AnimatedText from '../components/AnimatedText'
import FadeIn from '../components/FadeIn'
import ContactButton from '../components/ContactButton'
import { PROFILE } from '../profile'
import { ABOUT_IMAGE } from '../data'

export default function AboutSection() {
  const img = ABOUT_IMAGE
  return (
    <section id="about" aria-labelledby="about-heading" className="relative bg-ink page-pad section-y">
      <div className="mx-auto max-w-page">
        <FadeIn>
          <p className="section-label mb-10">01 · About</p>
        </FadeIn>

        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.35fr)] lg:gap-16 xl:gap-20">
          <FadeIn delay={0.08} className="relative">
            <figure className="group relative aspect-[4/5] overflow-hidden border border-fg/10 bg-card">
              <img
                src={img}
                alt={`${PROFILE.firstName} playing guitar under neon lights`}
                loading="lazy"
                className="h-full w-full object-cover grayscale transition duration-700 group-hover:scale-[1.03] group-hover:grayscale-0"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent opacity-80" />
              <figcaption className="absolute bottom-5 left-5 font-mono text-[11px] uppercase tracking-[0.28em] text-fg/70">
                {PROFILE.socials.instagramHandle}
              </figcaption>
            </figure>
          </FadeIn>

          <div className="flex flex-col justify-between gap-10">
            <div>
              <p id="about-heading" className="sr-only">
                About {PROFILE.firstName}
              </p>
              <AnimatedText
                as="h2"
                text={PROFILE.aboutText}
                className="font-display text-2xl font-normal leading-[1.25] text-fg md:text-4xl lg:text-[2.65rem]"
                stagger={0.028}
              />
              <FadeIn delay={0.18}>
                <p className="mt-8 max-w-xl text-base leading-relaxed text-muted md:text-lg">
                  {PROFILE.aboutSecondary}
                </p>
              </FadeIn>
            </div>

            <FadeIn delay={0.22}>
              <ul className="flex flex-wrap gap-2">
                {PROFILE.skills.map((s) => (
                  <li key={s} className="chip">
                    {s}
                  </li>
                ))}
              </ul>
            </FadeIn>

            <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
              <FadeIn>
                <TerminalCard
                  lines={[
                    {
                      cmd: 'whoami',
                      out: [`${PROFILE.firstName.toLowerCase()}: ${PROFILE.role} @ ${PROFILE.company}`],
                    },
                    {
                      cmd: 'cat education.txt',
                      out: PROFILE.education.map((e) => `${e.degree} · ${e.school}`),
                    },
                    { cmd: 'ls ./toolkit', out: ['Azure  VMware  Wireshark  Python  C#'] },
                    {
                      cmd: 'ls ./clients',
                      out: ['Clayhouse Stanmore  Golden Temple House', 'Tom and Gerrys  Wild Flour Redfern'],
                    },
                    { cmd: './play --guitar --loud', out: ['riffing under neon LEDs…'] },
                  ]}
                />
              </FadeIn>
              <FadeIn delay={0.15} direction="left">
                <motion.figure
                  whileHover={{ rotate: 0, y: -4 }}
                  initial={{ rotate: 5 }}
                  className="mx-auto w-40 border border-fg/10 bg-fg p-2 pb-7 shadow-lift md:w-44"
                  style={{ rotate: 5 }}
                >
                  <img
                    src={PROFILE.graduationPhoto}
                    alt={`${PROFILE.firstName} at his Kaplan Business School graduation`}
                    loading="lazy"
                    className="aspect-[4/5] w-full object-cover"
                  />
                  <figcaption className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-ink">
                    <GraduationCap size={12} aria-hidden />
                    M.IT Cyber · Kaplan
                  </figcaption>
                </motion.figure>
              </FadeIn>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-fg/10 pt-10">
              {PROFILE.stats.map((s, i) => (
                <FadeIn key={s.label} delay={0.1 * i}>
                  <p className="num text-3xl font-medium text-fg md:text-5xl">
                    {s.value}
                  </p>
                  <p className="mt-2 font-body text-[10px] font-medium uppercase tracking-[0.2em] text-muted">
                    {s.label}
                  </p>
                </FadeIn>
              ))}
            </div>

            <FadeIn delay={0.25}>
              <ContactButton label="Let’s talk" />
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  )
}
