import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { useRef } from 'react'
import { ArrowUp } from 'lucide-react'
import FadeIn from '../components/FadeIn'
import AnimatedText from '../components/AnimatedText'
import LiveProjectButton from '../components/LiveProjectButton'
import ContactButton from '../components/ContactButton'
import SocialLinks from '../components/SocialLinks'
import { PROJECTS, type Project } from '../data'
import { FULL_NAME } from '../profile'

const YEAR = new Date().getFullYear()

type CardProps = {
  project: Project
  index: number
  total: number
  progress: MotionValue<number>
  reduce: boolean | null
}

function ProjectCard({ project, index, total, progress, reduce }: CardProps) {
  const targetScale = 1 - (total - index) * 0.025
  const start = index / total
  const scale = useTransform(progress, [start, 1], [1, reduce ? 1 : targetScale])
  const title = project.name ?? project.placeholderTitle

  return (
    <div
      className="sticky flex h-screen items-start justify-center pt-[10vh]"
      style={{ top: `${index * 18}px` }}
    >
      <motion.article
        style={{ scale, transformOrigin: 'top center' }}
        className="relative w-full overflow-hidden border border-fg/10 bg-card p-5 shadow-lift md:p-8"
      >
        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.35fr]">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <div className="mb-6 flex flex-wrap items-center gap-3">
                <span className="num text-5xl font-medium text-fg md:text-6xl">
                  {project.number}
                </span>
                <span className="border border-fg/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.28em] text-muted">
                  {project.category}
                </span>
                {project.year && (
                  <span className="num ml-auto text-xs text-muted">{project.year}</span>
                )}
              </div>
              <h3 className="font-display text-2xl font-medium leading-[1.05] tracking-tight text-fg md:text-4xl">
                {title}
              </h3>
              {project.placeholder && (
                <p className="mt-3 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-fg/40">
                  <span className="h-1.5 w-1.5 rounded-full bg-fg/40" /> Name &amp; link coming soon
                </p>
              )}
              <p className="mt-5 max-w-md text-base leading-relaxed text-muted">{project.description}</p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {project.tags.map((t) => (
                  <li key={t} className="chip">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <LiveProjectButton href={project.liveUrl} label={project.liveLabel} />
          </div>

          <a
            href={project.liveUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${title}`}
            className="group/grid relative grid h-[36vh] grid-cols-2 grid-rows-2 gap-2 md:h-[50vh] md:gap-3"
          >
            <span className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 scale-0 items-center justify-center rounded-full bg-brass font-mono text-[10px] uppercase tracking-widest text-ink transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/grid:scale-100">
              Open
            </span>
            <div className="group row-span-2 overflow-hidden border border-fg/5">
              <img
                src={project.images[0]}
                alt={`${title} hero`}
                loading="lazy"
                className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
              />
            </div>
            <div className="group overflow-hidden border border-fg/5">
              <img
                src={project.images[1]}
                alt={`${title} detail`}
                loading="lazy"
                className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
              />
            </div>
            <div className="group overflow-hidden border border-fg/5">
              <img
                src={project.images[2]}
                alt={`${title} detail`}
                loading="lazy"
                className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
              />
            </div>
          </a>
        </div>
      </motion.article>
    </div>
  )
}

export default function ProjectsSection() {
  const container = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: container, offset: ['start start', 'end end'] })

  return (
    <section id="projects" aria-labelledby="projects-heading" className="relative bg-ink page-pad pt-24 md:pt-36">
      <div className="mx-auto max-w-page">
        <div className="mb-12 flex flex-col justify-between gap-8 border-b border-fg/10 pb-10 md:flex-row md:items-end">
          <div>
            <FadeIn>
              <p className="section-label mb-6">03 · Selected Work</p>
            </FadeIn>
            <h2 id="projects-heading" className="sr-only">
              Featured projects
            </h2>
            <AnimatedText
              as="p"
              text="Featured projects"
              className="font-display text-5xl font-medium tracking-tight text-fg md:text-7xl lg:text-8xl"
            />
          </div>
          <FadeIn delay={0.15}>
            <p className="max-w-sm text-base leading-relaxed text-muted">
              Websites for Sydney cafes &amp; small businesses, cyber security by profession, guitar for the soul.
            </p>
          </FadeIn>
        </div>

        <div ref={container} className="relative">
          {PROJECTS.map((p, i) => (
            <ProjectCard
              key={p.number}
              project={p}
              index={i}
              total={PROJECTS.length}
              progress={scrollYProgress}
              reduce={reduce}
            />
          ))}
        </div>

        <div id="contact" className="relative border-t border-fg/10 py-24 text-center md:py-32">
          <FadeIn>
            <p className="section-label mb-6">04 · Contact</p>
          </FadeIn>
          <AnimatedText
            as="h2"
            text="Let’s make some noise together"
            className="mx-auto max-w-4xl font-display text-4xl font-medium leading-[1.05] tracking-tight text-fg md:text-6xl lg:text-7xl"
          />
          <FadeIn delay={0.25} className="mt-12 flex flex-col items-center gap-8">
            <ContactButton label="Contact me" variant="ember" />
            <SocialLinks />
          </FadeIn>
          <div className="mt-24 flex flex-col items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.22em] text-muted md:flex-row">
            <span>
              © {YEAR} {FULL_NAME}
            </span>
            <a href="#home" className="inline-flex items-center gap-2 transition-colors hover:text-brass">
              Back to top <ArrowUp size={12} aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
