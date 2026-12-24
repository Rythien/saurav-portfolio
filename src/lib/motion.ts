/**
 * MOTION SYSTEM — the single source of truth for every duration, ease and stagger.
 *
 * Nothing else in the codebase hard-codes a duration or an ease. GSAP tweens use
 * `EASE.x.gsap`, framer-motion uses `EASE.x.bezier`, CSS/Tailwind uses
 * `EASE.x.css` (exposed as `ease-enter` / `ease-state` / `ease-scroll` and
 * `duration-quick` / `duration-standard` / `duration-grand` via tailwind.config.ts),
 * and Lenis uses `EASE.scroll.fn`.
 *
 * Exception, by design: the kept head components (GeminiHead, MouseFollowHead,
 * HybridHead, RestingHead) own their spring physics and idle loops; those are a
 * character rig, not UI transitions.
 */

type Bezier = readonly [number, number, number, number]

/** Solve a CSS cubic-bezier as a JS easing function (for Lenis). */
function bezierFn([x1, y1, x2, y2]: Bezier) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dsx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x
      const d = dsx(t)
      if (Math.abs(err) < 1e-6 || Math.abs(d) < 1e-6) break
      t -= err / d
    }
    return sy(Math.min(1, Math.max(0, t)))
  }
}

const curve = (gsap: string, bezier: Bezier) => ({
  gsap,
  bezier: bezier as unknown as [number, number, number, number],
  css: `cubic-bezier(${bezier.join(',')})`,
  fn: bezierFn(bezier),
})

/** The easing family. */
export const EASE = {
  /** Entrances: things arriving on screen. */
  enter: curve('expo.out', [0.19, 1, 0.22, 1]),
  /** State changes: toggles, swaps, lifts, opacity drops. */
  state: curve('power2.inOut', [0.45, 0, 0.55, 1]),
  /** Scroll-linked motion and Lenis. GSAP name is registered as a CustomEase in lib/scroll.ts. */
  scroll: curve('scroll', [0.16, 1, 0.3, 1]),
  /** Constant speed — tickers only. */
  linear: curve('none', [0, 0, 1, 1]),
} as const

/** Durations, seconds. */
export const DUR = {
  quick: 0.4,
  standard: 0.8,
  grand: 1.2,
} as const

/** Staggers, seconds. */
export const STAGGER = {
  tight: 0.04,
  standard: 0.08,
} as const

/** Seconds → ms, for the few APIs that want ms. */
export const ms = (s: number) => Math.round(s * 1000)

/* ── Choreography constants (all derived from or sitting beside the tokens above) ── */

export const PRELOADER = {
  /** Fixed timeline length. */
  total: DUR.grand,
  /** Counter runs 000 → 100 over this window. */
  count: DUR.grand - DUR.quick,
  /** Veil lifts over the remaining window. */
  lift: DUR.quick,
  /** Hero reveal starts this far into the timeline, while the veil is still lifting. */
  revealAt: DUR.grand - DUR.quick,
  /** The intro timeline is finished and ENTER is settled by now, whatever the frame loop is doing. Never waits on an asset. */
  cap: 1.5,
  /**
   * ENTER gate FAILSAFE, not a timing choice. Five inputs already lift the gate at once (ENTER,
   * Space, Escape, a click, any scroll attempt); this timer exists only for the case where the
   * ENTER control is unreachable (it failed to render, focus is lost, an assistive setup that
   * sends none of those inputs).
   * Basis, MEASURED: cold-load asset-ready time at 1440 (both webfonts + the head sprite, empty
   * cache, production build, 5 runs each): fast connection median 557 ms (max 617); DevTools
   * Fast 3G median 4124 ms (max 4134). Failsafe = Fast 3G worst × 1.5 margin, rounded up: 6.5 s,
   * so even on a slow connection the gate's own text has rendered before it gives way.
   * Deliberately unrelated to HybridHead's START_FALLBACK_MS (8 s, the head rig's own video
   * fallback; HybridHead is not currently mounted): the two never share a value, so on a slow
   * load one can never mask the other.
   */
  autoLift: 6.5,
  storageKey: 'saurav:intro-seen',
} as const

export const TICKER = {
  /** Resting speed of every ticker. */
  pxPerSecond: 48,
  /** Footer ticker: extra speed per px/frame of scroll velocity. */
  boostPerVelocity: 0.12,
  /** Footer ticker: ceiling on timeScale. */
  maxTimeScale: 5,
  /** Footer ticker: how quickly speed follows velocity (0–1 per frame). */
  follow: 0.08,
} as const

/**
 * SECTION WIPE: these numbers were MEASURED from the reference (docs/reference-notes.md §3),
 * not chosen. 1440×900, real wheel input, 50 px steps across two boundaries.
 *
 * Each section is a layer in its own colours. Its colour field (and the text inside it) is
 * revealed by a clip-path whose front enters at the bottom of the screen and sweeps up.
 */
export const WIPE = {
  /** The wipe starts when the incoming section's top reaches this fraction of the viewport (mid-screen). Measured: 0.48–0.50. */
  startAt: 0.5,
  /** Scroll distance the wipe takes, as a fraction of viewport height. Measured: 350–400 px at 900 px → 0.39–0.44. */
  span: 0.4,
  /**
   * Front speed as a multiple of scroll speed. Measured: 2.0× and 2.29×.
   * Not an input: with startAt and span driving a linear inset, the front moves at
   * 1 + (1 − startAt) / span = 2.25×, inside the measured range. Kept as the cross-check
   * the wipe test asserts against.
   */
  frontSpeed: 2,
} as const

/**
 * TORN EDGE on the wipe front (lib/tear.ts). Measured against the reference in STEP 0b and
 * tuned on dev/noise.html against the same metric code, both engines:
 * amplitude ~90 → 106-155 → 28 px across a wipe, 3-5 lobes 300-400 px apart, fine serration,
 * islands up to ~140 px ahead of the front, mid-wipe only.
 *
 * Model: above the front a pixel is filled when ramp + noise ≥ 1. ONE static noise field,
 * read twice: the ridge reads a short convex ramp, the islands a longer shallow tail of it.
 */
export const TEAR = {
  /** Ramp length at the envelope's peak, px. */
  zPeak: 250,
  /** Envelope across the wipe: zPeak · sin(πp)^shape. 0.9 gives ~90 px entering, ~28 px at the end. */
  shape: 0.9,
  /** Ridge ramp curve t^k: the ridge sits on its steep part. */
  rampK: 2.5,
  /** The ramp is full this fraction of Z short of the front, so the edge never runs along the band's straight bottom. */
  margin: 0.12,
  /** Island readout: the tail reaches tail × the ridge ramp. The one constant the islands add (lead 118-136 px). */
  tail: 1.2,
  /** Tail height: 1 − 0.8, where the noise roll-off begins (not tuned): the tail passes only the field's top band. */
  tailH: 0.2,
  /** Field velocity as a multiple of the front's own (reference: +1.4 px right, 0.75 px up per scroll px against the front's 1.5). */
  drift: [0.93, -0.5],
  /** Noise tile (seamless both ways) and its octave weights, lattice 341 px → 5.3 px. Mid octaves carry the islands (blobs, not speckle). */
  tile: [2048, 1024],
  octaves: [1, 0.6, 0.5, 0.4, 0.12, 0.03, 0.01],
  /** Top percentile mapped to the roll-off: islands are the field's highest spots. */
  hi: 0.97,
  /** Where each transition samples the one tile (by layer index, cycling). */
  regions: [
    [0, 0],
    [731, 389],
    [1303, 157],
    [419, 811],
  ],
  /** The hero's STATIC tear (no scroll): its own region of the tile, away from every wipe's. Chosen by
   *  search: no islands on the head at 1440 or 390, and the ridge reaching into his hair at both. */
  heroRegion: [950, 60],
  /** The hero's ramp length, px: the mid-wipe look, a little shorter so the islands stay off the type. */
  heroZ: 200,
  /** The hero tear's sway: the BAND ELEMENT oscillates (a compositor transform; the filtered band is
   *  never repainted), two sines with NON-HARMONIC periods (16 and 23 share no factor: the path takes
   *  368 s to repeat). [x, y]: amplitude px, period s. Peak speed ~6.6 px/s across, ~5.5 down.
   *  Off under reduced motion. Chapter wipes never sway: they stay scroll-driven.
   *  Below md (768 px, Tailwind's default) the vertical reach is clamped (ampNarrow): at 390 the sway's
   *  highest point only just crossed the top of the hair, so a phone drawing it a little lower could
   *  lose the bite or, the other way, cut into the head. */
  heroSway: { amp: [24, 14], period: [23, 16], ampNarrow: [24, 10], narrowBelow: 768 },
  /** The hero phrases' torn reveal (BY DAY, BY NIGHT): a third region, clear of the hero band's and every wipe's. */
  textRegion: [1427, 863],
  /** The chapter OPENERS' wipes (01-04, by chapter): the incoming tear carries the chapter's number and
   *  title (Layer `reveal`, lib/wipe.ts). One region per chapter, clear of the cycling wipe regions above
   *  (which would give 01 and 04 the same one) and of the hero's two. */
  openerRegions: [
    [1720, 300],
    [240, 560],
    [1090, 690],
    [560, 120],
  ],
} as const

/**
 * HERO CHOREOGRAPHY (sections/HeroSection.tsx). The sentence is "by day … by night": BY DAY
 * lands, a beat, then BY NIGHT. The reveal runs on EASE.state so a phrase lands at its end,
 * and the beat is measured from there.
 */
export const HERO = {
  /** The pause between BY DAY landing and BY NIGHT starting, seconds. */
  beat: 0.35,
  /** One phrase's torn reveal, seconds. */
  reveal: DUR.grand,
} as const

export const SKEW = {
  /** Degrees of skewY per px/frame of scroll velocity, before the clamp. */
  perVelocity: 0.06,
} as const

export const SCROLL_FX = {
  /** Global skewY clamp, degrees. */
  maxSkew: 1.5,
  /** Contact statement start scale. */
  contactFrom: 0.92,
  /** Contact accent word arrives this much later. */
  accentLag: 0.15,
  /** Projects cards scale from → 1 as they centre. */
  cardFrom: 0.94,
  /** Dimmed siblings in the services list. */
  dimTo: 0.4,
  /** Section headings trigger at this viewport line. */
  headingStart: 'top 75%',
} as const

/**
 * THE PHOTO SYSTEM: two behaviours, deliberately separate (components/Plate.tsx, components/Chip.tsx).
 * Rates are the fraction of scroll speed an element moves at: 1 = with the page. Both are driven by
 * one pass over an array in the GSAP ticker that drives Lenis (lib/parallax.ts), transforms only.
 * Translation only: nothing scales (the plate's 0.85 → 1 entry scale was removed on 2026-12-11: the
 * reference plate keeps one width through its whole entry, and the scale made the motion fussy).
 * Reduced motion: rate 1, a fade on arrival instead.
 */
export const PHOTO = {
  plate: {
    /** Slightly slower than the page, so the statement's display type overtakes it. */
    rate: 0.9,
    /** Width as a fraction of the viewport, measured from the reference (887 px, constant, through its entry). */
    width: 0.46,
    /** Below 1024, stacked above or below its statement: big enough to stay a plate, not a chip. */
    widthStacked: 0.8,
  },
  chip: {
    /** Visibly slower than everything else: the lag IS the effect. Near 1 it reads as plain scrolling. */
    rate: 0.75,
    /** Width as a fraction of the viewport, measured from the reference (2026-12-13): most of its photos are
     *  framed thumbnails at 15-20% of the viewport. The DOMINANT photo class; the plate is the exception. */
    width: [0.15, 0.2],
    /** Below 1024 a chip is this many times its vw fraction (30-40vw): at 390, 15vw is a 58 px stamp. */
    stackedScale: 2,
  },
  /** Reduced motion: the fade on arrival, seconds. */
  fade: 0.6,
} as const

/**
 * CHAPTER 03's COLLAGE (sections/chapters/NightCollage.tsx): an entrance that plays once by time, then parallax.
 */
export const COLLAGE = {
  /** ScrollTrigger start: 35% of the section uncovered by the wipe (top at 0.34 of the screen). */
  start: 'top 35%',
  /** Below 1024: the small pair's own start, when its box enters the screen (its parallax holds it higher than that). */
  pairStart: 'top bottom',
  /** Seconds between one piece starting and the next: torn, BY, NIGHT, splat, loop, taped. */
  step: 0.12,
  duration: DUR.grand,
  fade: DUR.quick,
  ease: EASE.enter.gsap,
  /** The taped photo's slight overshoot. */
  settle: 'back.out(1.4)',
  /** night-torn: rises this far, from this scale, turned this much past its resting tilt (-3 → -8). */
  rise: 80,
  tornScale: 1.08,
  tornTurn: -5,
  /** BY and NIGHT start this far below their masks, percent of their own height. */
  maskFrom: 115,
  splatScale: 0.6,
  loopTurn: -60,
  drop: 60,
  /** Parallax rates (lib/parallax.ts): 1 = with the page. The title has none. */
  rates: { torn: 0.92, splat: 0.85, taped: 0.8 },
} as const

/** Layout constants that motion depends on (anchor offsets). Keep in step with index.css. */
export const CHROME = {
  headerDesktop: 72,
  headerMobile: 64,
  anchorGap: 48,
} as const

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
