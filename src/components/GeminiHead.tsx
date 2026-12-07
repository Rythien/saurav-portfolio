import {
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { useEffect, useRef, useState, type Ref } from 'react'
import headBase from '../assets/hero/saurav-g-base.webp'
import irisL from '../assets/hero/saurav-g-iris-L.png'
import irisR from '../assets/hero/saurav-g-iris-R.png'
import glintL from '../assets/hero/saurav-g-glint-L.png'
import { GEMINI_EYES, GEMINI_H, GEMINI_W } from './geminiEyes'
import { HEAD_FEATHER, HEAD_FRAME_CLASS } from './headFrame'

/**
 * Interactive hero head — Saurav's glossy Gemini 3D portrait (final frame of the
 * Gemini clip), rigged exactly like the original Jack MouseFollowHead:
 *
 * Layers in the still's 720×870 image space (see scripts/gemini-head/build.py):
 *  - base: the portrait with both irises painted out (clean sclera sockets)
 *  - per eye, clipped to the traced eye opening:
 *      iris sprite cut from the portrait, slid toward the cursor (spring, few px)
 *      static wet-eye glint that stays put above the moving iris
 *      blink: skin lid sweeping down + lash line, at natural random intervals
 * Whole head: perspective rotateX/Y/Z + small magnet pull toward the cursor,
 * near-scale, moving specular sheen, idle bob + subtle breathing, recentres when
 * the cursor leaves. Touch / prefers-reduced-motion → calm bob only.
 *
 * Same frame box + feathered mask as the previous hero head (headFrame.ts).
 */

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const MAGNET_STRENGTH = 9
const MAX_SHIFT_X = 16
const MAX_SHIFT_Y = 11
const MAX_ROT_Y = 10 // deg
const MAX_ROT_X = 7 // deg
const MAX_ROT_Z = 2 // deg
const HEAD_SPRING = { stiffness: 90, damping: 17, mass: 0.8 }
const EYE_SPRING = { stiffness: 260, damping: 22, mass: 0.4 }
/** Iris travel in image px (iris radius ≈ 19px) — never far enough to expose a hole. */
const IRIS_MAX_X = 7.5
const IRIS_MAX_Y = 2.5
const IRIS_REACH_PX = 260
/** Blink: ~170ms close/open, every 2.6–6.2s, occasional double blink. */
const BLINK_MIN_MS = 2600
const BLINK_MAX_MS = 6200
const IDLE_BOB = { repeat: Infinity, ease: 'easeInOut' as const }
const BREATH = { duration: 4.2, repeat: Infinity, ease: 'easeInOut' as const }

type EyeKey = keyof typeof GEMINI_EYES

function Eye({
  k,
  src,
  glint,
  px,
  py,
  lid,
  anchorRef,
}: {
  k: EyeKey
  src: string
  glint?: string
  px: MotionValue<number>
  py: MotionValue<number>
  lid: MotionValue<number>
  anchorRef: Ref<SVGCircleElement>
}) {
  const e = GEMINI_EYES[k]
  const [bx, by, bw, bh] = e.bbox
  const pad = 3
  const lidH = bh + pad * 2
  const lashY = useTransform(lid, (v) => v * (lidH - 2.5))
  const lashOpacity = useTransform(lid, [0, 0.08, 1], [0, 1, 1])
  const g = e.glint
  return (
    <>
      <circle ref={anchorRef} cx={e.cx} cy={e.cy} r={1} fill="none" />
      <g clipPath={`url(#gh-eye-clip-${k})`}>
        <motion.image
          href={src}
          x={e.irisX}
          y={e.irisY}
          width={e.irisSize}
          height={e.irisSize}
          style={{ x: px, y: py }}
        />
        {glint && g && <image href={glint} x={g.x} y={g.y} width={g.w} height={g.h} />}
        <motion.rect
          x={bx - pad}
          y={by - pad}
          width={bw + pad * 2}
          height={lidH}
          fill={`url(#gh-lid-skin-${k})`}
          style={{ scaleY: lid, originY: 0 }}
        />
        <motion.rect
          x={bx - pad}
          y={by - pad - 1}
          width={bw + pad * 2}
          height={2.5}
          rx={1.25}
          fill="#140c0a"
          style={{ y: lashY, opacity: lashOpacity }}
        />
      </g>
    </>
  )
}

export default function GeminiHead({ className }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const leftRef = useRef<SVGCircleElement>(null)
  const rightRef = useRef<SVGCircleElement>(null)
  const inView = useInView(wrapRef)

  const [allowMotion] = useState(
    () => typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [interactive] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  const nx = useMotionValue(0)
  const ny = useMotionValue(0)
  const tx = useMotionValue(0)
  const ty = useMotionValue(0)
  const near = useMotionValue(0)
  const sx = useSpring(nx, HEAD_SPRING)
  const sy = useSpring(ny, HEAD_SPRING)
  const x = useSpring(tx, HEAD_SPRING)
  const y = useSpring(ty, HEAD_SPRING)
  const nearS = useSpring(near, { stiffness: 140, damping: 20 })

  const lpx = useSpring(0, EYE_SPRING)
  const lpy = useSpring(0, EYE_SPRING)
  const rpx = useSpring(0, EYE_SPRING)
  const rpy = useSpring(0, EYE_SPRING)
  const lid = useMotionValue(0)

  // Cursor tracking: head tilt + magnet + iris aim (fine pointer only, while in view)
  useEffect(() => {
    if (!interactive || !inView) return

    const aim = (
      el: SVGCircleElement | null,
      cx: number,
      cy: number,
      mx: MotionValue<number>,
      my: MotionValue<number>,
    ) => {
      if (!el) return
      const r = el.getBoundingClientRect()
      const dx = cx - (r.left + r.width / 2)
      const dy = cy - (r.top + r.height / 2)
      const dist = Math.hypot(dx, dy) || 1
      const reach = Math.min(dist / IRIS_REACH_PX, 1)
      mx.set((dx / dist) * reach * IRIS_MAX_X)
      my.set((dy / dist) * reach * IRIS_MAX_Y)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      const el = wrapRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height * 0.5
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      nx.set(clamp(dx / (window.innerWidth * 0.5), -1, 1))
      ny.set(clamp(dy / (window.innerHeight * 0.5), -1, 1))
      tx.set(clamp(dx / MAGNET_STRENGTH, -MAX_SHIFT_X, MAX_SHIFT_X))
      ty.set(clamp(dy / MAGNET_STRENGTH, -MAX_SHIFT_Y, MAX_SHIFT_Y))
      const pad = 80
      near.set(
        e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad
          ? 1
          : 0,
      )
      aim(leftRef.current, e.clientX, e.clientY, lpx, lpy)
      aim(rightRef.current, e.clientX, e.clientY, rpx, rpy)
    }
    const recenter = () => {
      ;[nx, ny, tx, ty, near, lpx, lpy, rpx, rpy].forEach((m) => m.set(0))
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', recenter)
    window.addEventListener('blur', recenter)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', recenter)
      window.removeEventListener('blur', recenter)
      recenter()
    }
  }, [interactive, inView, nx, ny, tx, ty, near, lpx, lpy, rpx, rpy])

  // Natural blink at random intervals (interactive only), occasionally a double blink
  useEffect(() => {
    if (!interactive || !inView) return
    let timer: number | undefined
    let cancelled = false
    const blinkOnce = () =>
      animate(lid, [0, 1, 1, 0], { duration: 0.19, times: [0, 0.4, 0.55, 1], ease: 'easeInOut' })
    const schedule = () => {
      timer = window.setTimeout(async () => {
        if (cancelled) return
        if (!document.hidden) {
          await blinkOnce()
          if (!cancelled && Math.random() < 0.18) {
            await new Promise((res) => window.setTimeout(res, 90))
            if (!cancelled) await blinkOnce()
          }
        }
        if (!cancelled) schedule()
      }, BLINK_MIN_MS + Math.random() * (BLINK_MAX_MS - BLINK_MIN_MS))
    }
    schedule()
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
      lid.set(0)
    }
  }, [interactive, inView, lid])

  const rotateY = useTransform(sx, [-1, 1], [-MAX_ROT_Y, MAX_ROT_Y])
  const rotateX = useTransform(sy, [-1, 1], [MAX_ROT_X, -MAX_ROT_X])
  const rotateZ = useTransform(sx, [-1, 1], [-MAX_ROT_Z, MAX_ROT_Z])
  const nearScale = useTransform(nearS, [0, 1], [1, 1.03])
  const shineX = useTransform(sx, [-1, 1], [28, 72])
  const shineY = useTransform(sy, [-1, 1], [22, 62])
  const sheen = useMotionTemplate`radial-gradient(circle at ${shineX}% ${shineY}%, rgba(255,255,255,0.26), rgba(255,245,220,0.1) 26%, rgba(255,255,255,0) 50%)`

  // Interactive: livelier bob + breathing. Touch / reduced motion: calm bob only.
  const bob = interactive
    ? { y: [0, -6, 0], transition: { ...IDLE_BOB, duration: 5.5 } }
    : allowMotion
      ? { y: [0, -4, 0], transition: { ...IDLE_BOB, duration: 6.5 } }
      : { y: [0, -2, 0], transition: { ...IDLE_BOB, duration: 8 } }

  return (
    <div ref={wrapRef} className={className}>
      <div className="absolute inset-0 flex items-center justify-center" style={{ perspective: 1100 }}>
        <motion.div
          className={HEAD_FRAME_CLASS}
          style={
            interactive
              ? { x, y, rotateX, rotateY, rotateZ, scale: nearScale, transformStyle: 'preserve-3d' }
              : undefined
          }
        >
          <motion.div className="absolute inset-0" animate={{ y: bob.y }} transition={bob.transition}>
            <motion.div
              className="absolute inset-0 overflow-hidden"
              style={{ WebkitMaskImage: HEAD_FEATHER, maskImage: HEAD_FEATHER }}
              animate={interactive ? { scale: [1, 1.01, 1] } : { scale: 1 }}
              transition={interactive ? BREATH : { duration: 0.6 }}
            >
              <svg
                viewBox={`0 0 ${GEMINI_W} ${GEMINI_H}`}
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 h-full w-full select-none"
                role="img"
                aria-label="Saurav — interactive 3D portrait whose eyes follow your cursor"
              >
                <defs>
                  {(Object.keys(GEMINI_EYES) as EyeKey[]).map((k) => (
                    <g key={k}>
                      <clipPath id={`gh-eye-clip-${k}`}>
                        <polygon points={GEMINI_EYES[k].poly} />
                      </clipPath>
                      <linearGradient id={`gh-lid-skin-${k}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={GEMINI_EYES[k].lidColor} />
                        <stop offset="0.7" stopColor={GEMINI_EYES[k].lowerColor} />
                        <stop offset="1" stopColor={GEMINI_EYES[k].lowerColor} />
                      </linearGradient>
                    </g>
                  ))}
                </defs>
                <image href={headBase} width={GEMINI_W} height={GEMINI_H} />
                <Eye k="L" src={irisL} glint={glintL} px={lpx} py={lpy} lid={lid} anchorRef={leftRef} />
                <Eye k="R" src={irisR} px={rpx} py={rpy} lid={lid} anchorRef={rightRef} />
              </svg>
              {interactive && (
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 mix-blend-soft-light"
                  style={{ background: sheen }}
                />
              )}
              {/* faint brass rim glint for the glossy CGI feel */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-30 mix-blend-overlay"
                style={{
                  background:
                    'radial-gradient(ellipse at 74% 42%, rgba(201,162,39,0.3), transparent 42%), radial-gradient(ellipse at 30% 22%, rgba(255,255,255,0.16), transparent 40%)',
                }}
              />
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  )
}
