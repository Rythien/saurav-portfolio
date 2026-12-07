import { motion, useReducedMotion, type Variants } from 'framer-motion'
import type { ElementType } from 'react'

type AnimatedTextProps = {
  text: string
  as?: ElementType
  className?: string
  delay?: number
  /** Stagger between words in seconds. */
  stagger?: number
  once?: boolean
}

const container = (delay: number, stagger: number): Variants => ({
  hidden: {},
  visible: { transition: { delayChildren: delay, staggerChildren: stagger } },
})

const word: Variants = {
  hidden: { y: '100%', opacity: 0 },
  visible: {
    y: '0%',
    opacity: 1,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
}

export default function AnimatedText({
  text,
  as: Tag = 'p',
  className,
  delay = 0,
  stagger = 0.045,
  once = true,
}: AnimatedTextProps) {
  const reduce = useReducedMotion()
  const words = text.split(' ')

  if (reduce) {
    return <Tag className={className}>{text}</Tag>
  }

  return (
    <Tag className={className} aria-label={text}>
      <motion.span
        className="inline"
        variants={container(delay, stagger)}
        initial="hidden"
        whileInView="visible"
        viewport={{ once, margin: '-60px' }}
        aria-hidden
      >
        {words.map((w, i) => (
          <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span className="inline-block" variants={word}>
              {w}
              {i < words.length - 1 ? '\u00A0' : ''}
            </motion.span>
          </span>
        ))}
      </motion.span>
    </Tag>
  )
}
