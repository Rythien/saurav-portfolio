import { ArrowUpRight, Cloud, CodeXml, Coffee, Guitar, ShieldCheck } from 'lucide-react'
import FadeIn from '../components/FadeIn'
import AnimatedText from '../components/AnimatedText'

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

export default function ServicesSection() {
  return (
    <section id="services" aria-labelledby="services-heading" className="relative bg-surface page-pad section-y">
      <div className="mx-auto max-w-page">
        <div className="mb-14 flex flex-col justify-between gap-8 border-b border-fg/10 pb-10 md:mb-16 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <FadeIn>
              <p className="section-label mb-6">02 · Services</p>
            </FadeIn>
            <h2 id="services-heading" className="sr-only">
              What I do
            </h2>
            <AnimatedText
              as="p"
              text="What I do"
              className="font-display text-5xl font-medium tracking-tight text-fg md:text-7xl lg:text-8xl"
            />
          </div>
          <FadeIn delay={0.15}>
            <p className="max-w-sm text-base leading-relaxed text-muted">
              Protect what matters, build what people use, and make some noise along the way.
            </p>
          </FadeIn>
        </div>

        <ul>
          {SERVICES.map(({ icon: Icon, title, desc }, i) => (
            <FadeIn key={title} delay={0.05 * i} distance={12}>
              <li className="group relative grid grid-cols-[auto_1fr_auto] items-center gap-5 overflow-hidden border-b border-fg/10 py-7 md:grid-cols-[72px_1.15fr_1.4fr_auto] md:gap-6 md:py-9">
                <span
                  aria-hidden
                  className="absolute inset-0 origin-left scale-x-0 bg-fg transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100"
                />
                <span className="num relative text-sm text-brass/80 transition-colors duration-500 group-hover:text-ink md:pl-2 md:text-base">
                  0{i + 1}
                </span>
                <h3 className="relative flex items-center gap-3 font-display text-xl font-medium tracking-tight text-fg transition-colors duration-500 group-hover:text-ink md:text-3xl">
                  <Icon className="hidden h-6 w-6 shrink-0 text-brass group-hover:text-ink md:block" strokeWidth={1.5} />
                  {title}
                </h3>
                <p className="relative col-span-3 text-sm leading-relaxed text-muted transition-colors duration-500 group-hover:text-ink/70 md:col-span-1 md:text-base">
                  {desc}
                </p>
                <span className="relative col-start-3 row-start-1 flex h-11 w-11 items-center justify-center border border-fg/15 text-fg transition-all duration-500 group-hover:rotate-45 group-hover:border-ink group-hover:text-ink md:col-auto md:row-auto md:mr-2">
                  <ArrowUpRight size={16} />
                </span>
              </li>
            </FadeIn>
          ))}
        </ul>
      </div>
    </section>
  )
}
