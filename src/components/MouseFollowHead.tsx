import {
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { useEffect, useRef, useState, type Ref } from 'react'
import headBase from '../assets/hero/saurav-glossy-base.webp'
import irisL from '../assets/hero/iris-L.png'
import irisR from '../assets/hero/iris-R.png'
import { EYES, HEAD_H, HEAD_W } from './headEyes'

/**
 * Motionsites-style glossy CGI hero head — Saurav likeness on Jack CGI structure.
 *
 * Layers in 1450×1570 image space:
 *  - base: rendered head with irises removed (sclera filled)
 *  - per eye: real iris PNG tracking the cursor, clipped to the eye opening,
 *    with lid shade + periodic blink lids
 * Whole head: magnet pull, perspective rotateX/Y/Z, near scale, specular sheen,
 * idle bob + subtle breathing. Touch / prefers-reduced-motion → calm bob only.
 */

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const MAGNET_STRENGTH = 3
const MAX_SHIFT_X = 60
const MAX_SHIFT_Y = 40
const HEAD_SPRING = { stiffness: 90, damping: 17, mass: 0.8 }
const EYE_SPRING = { stiffness: 260, damping: 22, mass: 0.4 }
const IRIS_MAX_X = 40
const IRIS_MAX_Y = 18
const BLINK = { duration: 4.6, times: [0, 0.93, 0.96, 1], repeat: Infinity, ease: 'easeInOut' as const }
const IDLE_BOB = { duration: 5.5, repeat: Infinity, ease: 'easeInOut' as const }
const BREATH = { duration: 4.2, repeat: Infinity, ease: 'easeInOut' as const }

type EyeKey = keyof typeof EYES

function Eye({
  k,
  src,
  px,
  py,
  anchorRef,
  blink,
}: {
  k: EyeKey
  src: string
  px: MotionValue<number>
  py: MotionValue<number>
  anchorRef: Ref<SVGCircleElement>
  blink: boolean
}) {
  const e = EYES[k]
  const [bx, by, bw, bh] = e.bbox
  const lidH = bh + 24
  return (
    <>
      <circle ref={anchorRef} cx={e.cx} cy={e.cy} r={1} fill="none" />
      <g clipPath={`url(#eye-clip-${k})`}>
        <motion.image href={src} x={e.irisX} y={e.irisY} width={e.irisSize} height={e.irisSize} style={{ x: px, y: py }} />
        <polygon points={e.poly} fill={`url(#lid-shade-${k})`} />
        {blink && (
          <>
            <motion.rect
              x={bx - 12}
              y={by - 12}
              width={bw + 24}
              height={lidH}
              fill={`url(#lid-skin-${k})`}
              style={{ originY: 0 }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: [0, 0, 1, 0] }}
              transition={BLINK}
            />
            <motion.rect
              x={bx - 12}
              y={by - 14}
              width={bw + 24}
              height={8}
              rx={4}
              fill="#0b0605"
              initial={{ y: 0 }}
              animate={{ y: [0, 0, lidH - 4, 0] }}
              transition={BLINK}
            />
          </>
        )}
      </g>
    </>
  )
}

export default function MouseFollowHead({ className }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const leftRef = useRef<SVGCircleElement>(null)
  const rightRef = useRef<SVGCircleElement>(null)
  const inView = useInView(wrapRef)

  const [interactive] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [allowMotion] = useState(
    () => typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const blink = allowMotion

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

  const lpx = useSpring(useMotionValue(0), EYE_SPRING)
  const lpy = useSpring(useMotionValue(0), EYE_SPRING)
  const rpx = useSpring(useMotionValue(0), EYE_SPRING)
  const rpy = useSpring(useMotionValue(0), EYE_SPRING)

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
      const reach = Math.min(dist / 260, 1)
      mx.set((dx / dist) * reach * IRIS_MAX_X)
      my.set((dy / dist) * reach * IRIS_MAX_Y)
    }

    const onMove = (e: PointerEvent) => {
      const el = wrapRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height * 0.55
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
    const onLeave = () => {
      ;[nx, ny, tx, ty, near, lpx, lpy, rpx, rpy].forEach((m) => m.set(0))
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [interactive, inView, nx, ny, tx, ty, near, lpx, lpy, rpx, rpy])

  const rotateY = useTransform(sx, [-1, 1], [-22, 22])
  const rotateX = useTransform(sy, [-1, 1], [16, -16])
  const rotateZ = useTransform(sx, [-1, 1], [-5, 5])
  const nearScale = useTransform(nearS, [0, 1], [1, 1.04])
  const shineX = useTransform(sx, [-1, 1], [18, 82])
  const shineY = useTransform(sy, [-1, 1], [12, 70])
  // Extra glossy Motionsites sheen (stronger specular)
  const sheen = useMotionTemplate`radial-gradient(circle at ${shineX}% ${shineY}%, rgba(255,255,255,0.32), rgba(255,245,220,0.12) 28%, rgba(255,255,255,0) 52%)`
  const shadowX = useTransform(x, (v) => v * -0.5)
  const shadowScale = useTransform(sy, [-1, 1], [0.85, 1.1])

  const mask = `url(${headBase}) center / 100% 100% no-repeat`

  // Touch / reduced-motion: gentle bob only (no magnet / iris / blink chase)
  const idleY = allowMotion ? [0, -8, 0] : [0, -3, 0]
  const breathScale = allowMotion ? [1, 1.012, 1] : [1, 1.004, 1]

  return (
    <div ref={wrapRef} className={className} style={{ perspective: 1200 }}>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute bottom-[2%] left-1/2 h-8 w-[55%] -translate-x-1/2 rounded-[50%] bg-black/70 blur-2xl"
        style={{ x: shadowX, scaleX: shadowScale }}
      />
      <motion.div
        animate={{ y: idleY }}
        transition={{ ...IDLE_BOB, duration: allowMotion ? 5.5 : 7 }}
        className="h-full w-full"
      >
        <motion.div
          animate={{ scale: breathScale }}
          transition={{ ...BREATH, duration: allowMotion ? 4.2 : 6 }}
          className="h-full w-full"
        >
          <motion.div
            style={
              interactive
                ? { x, y, rotateX, rotateY, rotateZ, scale: nearScale, transformStyle: 'preserve-3d' }
                : { transformStyle: 'preserve-3d' }
            }
            className="relative mx-auto h-full w-full will-change-transform"
          >
            <svg
              viewBox={`0 0 ${HEAD_W} ${HEAD_H}`}
              className="h-full w-full overflow-visible drop-shadow-[0_40px_60px_rgba(0,0,0,0.55)]"
              role="img"
              aria-label="Saurav Motionsites-style animated 3D head — portfolio hero"
            >
              <defs>
                {(Object.keys(EYES) as EyeKey[]).map((k) => {
                  const [, by, , bh] = EYES[k].bbox
                  return (
                    <g key={k}>
                      <clipPath id={`eye-clip-${k}`}>
                        <polygon points={EYES[k].poly} />
                      </clipPath>
                      <linearGradient
                        id={`lid-shade-${k}`}
                        gradientUnits="userSpaceOnUse"
                        x1="0"
                        y1={by}
                        x2="0"
                        y2={by + bh * 0.5}
                      >
                        <stop offset="0" stopColor="#000" stopOpacity="0.45" />
                        <stop offset="1" stopColor="#000" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id={`lid-skin-${k}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={EYES[k].lidColor} />
                        <stop offset="1" stopColor={EYES[k].lowerColor} />
                      </linearGradient>
                    </g>
                  )
                })}
              </defs>
              <image href={headBase} width={HEAD_W} height={HEAD_H} />
              <Eye k="L" src={irisL} px={lpx} py={lpy} anchorRef={leftRef} blink={blink && interactive} />
              <Eye k="R" src={irisR} px={rpx} py={rpy} anchorRef={rightRef} blink={blink && interactive} />
            </svg>
            <motion.div
              aria-hidden
              className="pointer-events-none absolute inset-0 mix-blend-soft-light"
              style={{ background: sheen, WebkitMask: mask, mask }}
            />
            {/* secondary brass rim glint for Motionsites gloss */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-40"
              style={{
                background:
                  'radial-gradient(ellipse at 72% 40%, rgba(201,162,39,0.35), transparent 45%), radial-gradient(ellipse at 28% 18%, rgba(255,255,255,0.2), transparent 40%)',
                WebkitMask: mask,
                mask,
              }}
            />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  )
}
