import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import restingStill from '../assets/hero/saurav-head-last.webp'
import { HEAD_FEATHER, HEAD_FRAME_CLASS } from './headFrame'

/**
 * Resting hero head — the Gemini portrait's exact final frame, framed identically
 * to the intro video (same 720×870 box, same feathered mask) so the handoff has no jump.
 *
 * Fine pointer: subtle perspective tilt (rotateX/Y) + small translate toward the cursor,
 * measured against the hero <section>, smoothed with springs.
 * Touch: calm idle bob/breathing only. prefers-reduced-motion: plain still.
 */

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const MAX_ROT_Y = 7 // deg
const MAX_ROT_X = 5 // deg
const MAX_SHIFT_X = 10 // px
const MAX_SHIFT_Y = 7 // px
const SPRING = { stiffness: 70, damping: 18, mass: 0.9 }
/** Let the intro finish fading before the still starts to tilt (keeps the handoff seamless). */
const PARALLAX_DELAY_MS = 900

const IDLE_BOB = { duration: 6.5, repeat: Infinity, ease: 'easeInOut' as const }
const BREATH = { duration: 5, repeat: Infinity, ease: 'easeInOut' as const }

const canHover = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

export default function RestingHead({ active, className }: { active: boolean; className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const inView = useInView(wrapRef)
  const reduce = !!useReducedMotion()
  const [finePointer] = useState(canHover)
  const [parallaxReady, setParallaxReady] = useState(false)

  const parallax = active && finePointer && !reduce
  const idle = active && !reduce

  // Arm parallax shortly after handoff so the first frames match the intro's final frame exactly.
  useEffect(() => {
    if (!parallax) return
    const t = window.setTimeout(() => setParallaxReady(true), PARALLAX_DELAY_MS)
    return () => {
      window.clearTimeout(t)
      setParallaxReady(false)
    }
  }, [parallax])

  const nx = useMotionValue(0)
  const ny = useMotionValue(0)
  const sx = useSpring(nx, SPRING)
  const sy = useSpring(ny, SPRING)

  useEffect(() => {
    if (!parallax || !parallaxReady || !inView) return
    const hero = (wrapRef.current?.closest('section') as HTMLElement | null) ?? null

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      const r = (hero ?? wrapRef.current)?.getBoundingClientRect()
      if (!r || r.width === 0 || r.height === 0) return
      // Cursor position relative to the hero centre, normalised to [-1, 1].
      nx.set(clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1))
      ny.set(clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1))
    }
    const reset = () => {
      nx.set(0)
      ny.set(0)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', reset)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', reset)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [parallax, parallaxReady, inView, nx, ny])

  const rotateY = useTransform(sx, [-1, 1], [-MAX_ROT_Y, MAX_ROT_Y])
  const rotateX = useTransform(sy, [-1, 1], [MAX_ROT_X, -MAX_ROT_X])
  const x = useTransform(sx, [-1, 1], [-MAX_SHIFT_X, MAX_SHIFT_X])
  const y = useTransform(sy, [-1, 1], [-MAX_SHIFT_Y, MAX_SHIFT_Y])

  return (
    <div
      ref={wrapRef}
      className={className ?? 'absolute inset-0 flex items-center justify-center'}
      style={{ perspective: 1100 }}
    >
      {/* Mouse parallax layer (identity transform until the cursor moves) */}
      <motion.div className={HEAD_FRAME_CLASS} style={parallax ? { x, y, rotateX, rotateY } : undefined}>
        {/* Calm idle bob + breathing; both keyframe loops start at rest, so no jump at handoff */}
        <motion.div
          className="absolute inset-0"
          animate={idle ? { y: [0, -5, 0] } : { y: 0 }}
          transition={idle ? IDLE_BOB : { duration: 0.6 }}
        >
          <motion.div
            className="absolute inset-0"
            style={{ WebkitMaskImage: HEAD_FEATHER, maskImage: HEAD_FEATHER }}
            animate={idle ? { scale: [1, 1.008, 1] } : { scale: 1 }}
            transition={idle ? BREATH : { duration: 0.6 }}
          >
            <img
              src={restingStill}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full select-none object-cover"
            />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  )
}
