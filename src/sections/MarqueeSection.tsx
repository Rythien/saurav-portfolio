import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { Asterisk } from 'lucide-react'
import { MARQUEE_IMAGES } from '../data'

const WORDS = [
  'Cyber Security',
  'Guitar',
  'Network Defense',
  'Digital Forensics',
  'Cafe Websites',
  'Riffs & Rhythm',
  'Azure',
  'Python',
]

export default function MarqueeSection() {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const xLeft = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['0%', '-50%'])
  const xRight = useTransform(scrollYProgress, [0, 1], reduce ? ['-25%', '-25%'] : ['-50%', '0%'])

  const textRow = [...WORDS, ...WORDS]
  const imageRow = [...MARQUEE_IMAGES, ...MARQUEE_IMAGES]

  return (
    <section
      ref={ref}
      aria-label="Skills and moments"
      className="relative overflow-hidden border-y border-fg/10 bg-surface py-16 md:py-24"
    >
      <motion.div
        style={{ x: xLeft }}
        className="flex w-max items-center gap-8 whitespace-nowrap will-change-transform"
      >
        {textRow.map((w, i) => (
          <span
            key={i}
            className="flex items-center gap-8 font-display text-5xl font-medium tracking-tight md:text-7xl lg:text-8xl"
          >
            <span
              className={
                i % 2
                  ? 'text-transparent [-webkit-text-stroke:1px_rgba(244,241,234,0.35)]'
                  : 'text-fg'
              }
            >
              {w}
            </span>
            <Asterisk className="h-7 w-7 shrink-0 text-brass/70 md:h-10 md:w-10" strokeWidth={1.5} />
          </span>
        ))}
      </motion.div>

      <motion.div style={{ x: xRight }} className="mt-12 flex w-max gap-4 will-change-transform md:gap-5">
        {imageRow.map((src, i) => (
          <figure
            key={i}
            className="relative h-52 w-40 shrink-0 overflow-hidden border border-fg/10 bg-card md:h-72 md:w-56"
          >
            <img
              src={src}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover grayscale transition duration-500 hover:scale-[1.03] hover:grayscale-0"
            />
          </figure>
        ))}
      </motion.div>
    </section>
  )
}
