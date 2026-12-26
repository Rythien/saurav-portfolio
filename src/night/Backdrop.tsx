import { useEffect, useRef } from 'react'
import { VIEW } from './constants'
import { fitStage } from './Play'
import { drawStage, stageReady } from './render'

/** The stage alone behind a DOM screen (title, results): the game's own draw and integer fit. */
export default function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let live = true
    const canvas = ref.current!
    const paint = () => {
      if (!live) return
      const f = fitStage(innerWidth, innerHeight, devicePixelRatio || 1)
      // 1:1 into the 480×270 backing store; CSS scales it by a whole number of device pixels
      Object.assign(canvas.style, { left: `${f.left}px`, top: `${f.top}px`, width: `${f.w}px`, height: `${f.h}px` })
      drawStage(canvas.getContext('2d')!)
    }
    stageReady().then(paint)
    window.addEventListener('resize', paint)
    return () => {
      live = false
      window.removeEventListener('resize', paint)
    }
  }, [])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <canvas ref={ref} width={VIEW.w} height={VIEW.h} className="absolute [image-rendering:pixelated]" />
    </div>
  )
}
