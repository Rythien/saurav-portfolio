import { motion, useMotionValue, useSpring, useTransform, useMotionTemplate } from 'framer-motion'
import { useRef, type MouseEvent, type ReactNode } from 'react'

type TiltCardProps = { children: ReactNode; className?: string; max?: number }

/** Subtle 3D perspective tilt with a moving specular highlight. */
export default function TiltCard({ children, className, max = 10 }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const spx = useSpring(px, { stiffness: 150, damping: 18 })
  const spy = useSpring(py, { stiffness: 150, damping: 18 })
  const rotateY = useTransform(spx, [0, 1], [-max, max])
  const rotateX = useTransform(spy, [0, 1], [max, -max])
  const gx = useTransform(spx, (v) => `${v * 100}%`)
  const gy = useTransform(spy, (v) => `${v * 100}%`)
  const shine = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.18), transparent 55%)`

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    px.set((e.clientX - r.left) / r.width)
    py.set((e.clientY - r.top) / r.height)
  }
  const reset = () => {
    px.set(0.5)
    py.set(0.5)
  }

  return (
    <div style={{ perspective: 1200 }} className={className}>
      <motion.div
        ref={ref}
        onMouseMove={onMove}
        onMouseLeave={reset}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative h-full w-full"
      >
        {children}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: shine }} />
      </motion.div>
    </div>
  )
}
