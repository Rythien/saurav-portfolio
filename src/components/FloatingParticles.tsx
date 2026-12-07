import { motion, useReducedMotion } from 'framer-motion'
import { useMemo } from 'react'

/** Deterministic pseudo-random so SSR/StrictMode renders are stable. */
const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280
  return x - Math.floor(x)
}

export default function FloatingParticles({ count = 18 }: { count?: number }) {
  const reduce = useReducedMotion()
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: rand(i + 1) * 100,
        top: rand(i + 101) * 100,
        size: 1.5 + rand(i + 201) * 2.5,
        duration: 7 + rand(i + 301) * 8,
        delay: rand(i + 401) * 5,
        drift: (rand(i + 501) - 0.5) * 40,
        opacity: 0.12 + rand(i + 601) * 0.35,
      })),
    [count],
  )

  if (reduce) return null

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full bg-brass"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            opacity: p.opacity,
            filter: 'blur(0.4px)',
          }}
          animate={{ y: [0, -28, 0], x: [0, p.drift, 0], opacity: [p.opacity, p.opacity * 0.25, p.opacity] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}
