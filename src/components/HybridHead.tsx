import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import RestingHead from './RestingHead'
import { HEAD_FEATHER, HEAD_FRAME_CLASS } from './headFrame'
import introMp4 from '../assets/hero/saurav-head-intro.mp4'
import introWebm from '../assets/hero/saurav-head-intro.webm'
import introPoster from '../assets/hero/saurav-head-first.webp'
import introLast from '../assets/hero/saurav-head-last.webp'

/**
 * Hybrid hero head:
 *  1. Muted, inline, autoplaying Gemini 3D portrait intro (~8.5s, 720×870 crop).
 *  2. On `ended` (or a fallback timer), the intro holds on its exact last frame
 *     and fades out over <RestingHead />: the same final-frame still, in the same
 *     720×870 box with the same feathered mask, which then gains a subtle mouse
 *     parallax tilt + calm idle bob (bob only on touch).
 * prefers-reduced-motion → skip the intro, plain resting still immediately.
 *
 * Both layers share identical geometry, so the handoff has no jump or reflow.
 */

type Phase = 'intro' | 'interactive'

/** Fallback if playback never starts (stalled network etc). */
// The head rig's own video fallback. Kept apart from the ENTER gate's failsafe (PRELOADER.autoLift,
// 6.5 s, motion.ts) so a slow load can never fire both at once and let one mask the other.
const START_FALLBACK_MS = 8000
/** Grace after the expected end of the clip if `ended` never fires. */
const END_GRACE_MS = 800
/** If autoplay is refused (e.g. iOS Low Power Mode), hold the still this long. */
const BLOCKED_HOLD_MS = 700
const XFADE = { duration: 1.1, ease: [0.22, 1, 0.36, 1] as const }
/** Resting still appears quickly beneath the (identical) held last frame, which then fades out. */
const REST_IN = { duration: 0.25, ease: 'easeOut' as const }

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function HybridHead({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  const [skipIntro] = useState(prefersReducedMotion)
  const [phase, setPhase] = useState<Phase>(() => (skipIntro ? 'interactive' : 'intro'))
  const [holdLast, setHoldLast] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const timerRef = useRef<number | undefined>(undefined)

  const clearTimer = () => {
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current)
    timerRef.current = undefined
  }

  const handoff = useCallback(() => {
    clearTimer()
    setHoldLast(true)
    setPhase('interactive')
  }, [])

  // Kick off playback explicitly (React doesn't reliably reflect `muted` before autoplay)
  useEffect(() => {
    if (skipIntro) return
    const v = videoRef.current
    timerRef.current = window.setTimeout(handoff, START_FALLBACK_MS)
    if (v) {
      v.muted = true
      v.defaultMuted = true
      const p = v.play()
      if (p) {
        p.catch((err: unknown) => {
          // Autoplay refused (NotAllowedError): show the matching last frame, then cross-fade.
          // Other rejections (e.g. AbortError on unmount) are left to the fallback timer.
          if (!(err instanceof DOMException) || err.name !== 'NotAllowedError') return
          clearTimer()
          setHoldLast(true)
          timerRef.current = window.setTimeout(handoff, BLOCKED_HOLD_MS)
        })
      }
    }
    return clearTimer
  }, [skipIntro, handoff])

  // Once actually playing, re-arm the safety timer to the clip's real remaining time.
  const onPlaying = () => {
    const v = videoRef.current
    if (!v || phase !== 'intro') return
    clearTimer()
    const remaining = Number.isFinite(v.duration) ? Math.max(0, v.duration - v.currentTime) : 8.5
    timerRef.current = window.setTimeout(handoff, remaining * 1000 + END_GRACE_MS)
  }

  // Reduced motion toggled on mid-intro → hand off immediately (derived, no effect).
  const interactive = phase === 'interactive' || !!reduce

  return (
    <div className={className}>
      {/* Post-intro: Gemini final-frame still with mouse parallax (same frame as the intro) */}
      <motion.div
        className="absolute inset-0"
        initial={skipIntro ? false : { opacity: 0 }}
        animate={{ opacity: interactive ? 1 : 0 }}
        transition={skipIntro ? { duration: 0 } : REST_IN}
        style={{ pointerEvents: 'none' }}
        aria-hidden
      >
        <RestingHead active={interactive} />
      </motion.div>

      {/* Intro: Gemini 3D portrait video, same slot */}
      <AnimatePresence>
        {!interactive && !skipIntro && (
          <motion.div
            key="intro"
            aria-hidden
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={XFADE}
          >
            <div
              className={HEAD_FRAME_CLASS}
              style={{ WebkitMaskImage: HEAD_FEATHER, maskImage: HEAD_FEATHER }}
            >
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                poster={introPoster}
                autoPlay
                muted
                playsInline
                preload="auto"
                disablePictureInPicture
                disableRemotePlayback
                onPlaying={onPlaying}
                onEnded={handoff}
                onError={handoff}
              >
                <source src={introWebm} type="video/webm" />
                <source src={introMp4} type="video/mp4" />
              </video>
              {/* Exact final frame — keeps the handoff frame stable while fading out */}
              {/* Always mounted (opacity 0) so it is decoded before the handoff */}
              <img
                src={introLast}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                style={{ opacity: holdLast ? 1 : 0 }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
