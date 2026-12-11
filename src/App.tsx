import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import HeroSection from './sections/HeroSection'
import PhotoBand from './sections/PhotoBand'
import AboutSection from './sections/AboutSection'
import ServicesSection from './sections/ServicesSection'
import ProjectsSection from './sections/ProjectsSection'
import ContactSection from './sections/ContactSection'
import Footer from './sections/Footer'
import ChapterTitle from './sections/chapter01/ChapterTitle'
import Education from './sections/chapter01/Education'
import ChapterHead from './sections/chapters/ChapterHead'
import RedStatement from './sections/chapters/RedStatement'
import NightSet from './sections/chapters/NightSet'
import Layer from './components/Layer'
import Header from './components/Header'
import Preloader from './components/Preloader'
import { Chips, type ChipSpec } from './components/Chip'
import { PHOTOS, PLATES } from './photos'
import { scrollState } from './lib/scroll'
import { useVelocitySkew } from './lib/useVelocitySkew'

// NIGHT is its own chunk: the DAY bundle does not carry the game.
const Night = lazy(() => import('./night/Night'))

/**
 * CHIPS per chapter (components/Chip.tsx): x is the left edge as a fraction of the page column, y the
 * top as a fraction of the layer. A chip at 0.75× stays on screen past its rest box and peaks at
 * ±(1/0.75 − 1) × (half a viewport + half its size), about ±170 px at 900 tall and ±195 at 1080, so it
 * needs a clear zone of its size plus ~340–390 px of height. Positions are inside the zones that are
 * clear at 1280, 1440 AND 1920 (text, media, rules); scripts/check-photos.cjs asserts the result.
 *
 * Chapters 01 and 03 have NO such zone: the Education layer is ruled and dense, and 03's head layer is
 * 728 px with the band in its lower 450. They carry no chips until space is made for them (open decision).
 */
const CHIPS: Record<string, ChipSpec[]> = {
  /** 02 BY DAY, the paper About layer: right of the chapter title and the about statement, above the rule. */
  byDay: [
    { photo: PHOTOS.kitchen, size: 112, x: 0.74, y: 0.14 },
    { photo: PHOTOS.handsWood, size: 96, x: 1, y: 0.235 },
  ],
  /** 04 AFTER HOURS, the paper Contact layer: either side of the centred contact block. */
  afterHours: [
    { photo: PHOTOS.purpleLeds, size: 128, x: 0.06, y: 0.55 },
    { photo: PHOTOS.letterbox, size: 112, x: 0.93, y: 0.3 },
  ],
}

const isNight = () => location.hash === '#night'

function Day() {
  useVelocitySkew() // re-binds whenever DAY mounts (its [data-skew] elements are new each time)
  return (
    <>
      <Preloader />
      <Header />
      <main className="relative">
        {/* CHAPTER 01 · GROUNDWORK: paper → red (statement only) → blue. docs/section-map.md */}
        {/* the hero is two layers: paper (BY DAY) and night (BY NIGHT, entered by its own static tear) */}
        <HeroSection />
        <Layer as="div" surface="red">
          <ChapterTitle id="groundwork" index={0} statement="Same [mindset] on both sides." plate={PLATES.groundwork} />
        </Layer>
        <Layer as="div" surface="blue">
          <Education />
        </Layer>
        {/*
          Chapters 02-04: PAPER IS THE REST STATE, punctuated by TWO colours. Each chapter opens on
          paper (its head, then its prose); blue carries its detail (02's disciplines, 03's pinned
          work); ONE red statement, verbatim from profile.ts, closes it; the next chapter wipes back
          to paper. Chapter 04 has no blue detail: it closes into night instead.
        */}
        {/* CHAPTER 02 · BY DAY: the role, the about text, the toolkit. Closes on subRole's first clause */}
        <Layer as="div" surface="paper">
          <Chips chips={CHIPS.byDay} />
          <ChapterHead index={1} id="by-day" />
          <AboutSection />
        </Layer>
        <Layer as="div" surface="blue">
          <ServicesSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text="Securing [networks]." plate={PLATES.byDay} />
        </Layer>
        {/* CHAPTER 03 · BY NIGHT: his photos, then the work (the pinned track). Closes on subRole's second clause */}
        <Layer as="div" surface="paper">
          <ChapterHead index={2} id="by-night" />
          <PhotoBand />
        </Layer>
        <Layer as="div" surface="blue">
          <ProjectsSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text="Building cafe websites and playing [guitar]." plate={PLATES.byNight} />
        </Layer>
        {/* CHAPTER 04 · AFTER HOURS: the handoff on paper, one red statement (the whole heroTagline:
            a question, then the invitation), then the single descent into night: NIGHT SET and the footer */}
        <Layer as="div" surface="paper">
          <Chips chips={CHIPS.afterHours} />
          <ChapterHead index={3} id="after-hours" />
          <ContactSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text={["Have you ever heard the silence spill its darkest secret?", "Stick around and [find out]."]} />
        </Layer>
      </main>
      {/*
        The last layer is at least one LARGE viewport tall: a wipe completes only when the layer's top
        reaches WIPE.startAt − WIPE.span (10%) of the viewport, and at the end of the page the top can
        rise no higher than innerHeight − its height. Shorter, the page would end mid-wipe.
      */}
      <Layer as="div" surface="night" bodyClassName="flex min-h-[100lvh] flex-col">
        <div className="flex w-full flex-1 items-center">
          <NightSet />
        </div>
        <Footer />
      </Layer>
    </>
  )
}

/**
 * DAY (portfolio) or NIGHT (game). NIGHT replaces the page entirely — DAY unmounts, so
 * nothing runs underneath — and leaving returns to the same scroll position.
 * Entry for now is /#night; the DAY|NIGHT toggle pill comes with the rest of Part B.
 */
export default function App() {
  const [night, setNight] = useState(isNight)
  const dayY = useRef(0)

  useEffect(() => {
    const onHash = () => {
      if (isNight() && !night) dayY.current = window.scrollY
      setNight(isNight())
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [night])

  useEffect(() => {
    const lenis = scrollState.lenis
    if (night) {
      lenis?.stop()
      return
    }
    // back to DAY: re-measure the freshly mounted triggers, then restore the position
    const id = requestAnimationFrame(() => {
      lenis?.start()
      lenis?.resize() // Lenis caches the scroll limit; NIGHT left it at one screen tall
      ScrollTrigger.refresh()
      if (lenis) lenis.scrollTo(dayY.current, { immediate: true, force: true })
      else window.scrollTo(0, dayY.current)
    })
    return () => cancelAnimationFrame(id)
  }, [night])

  const exitNight = () => {
    history.pushState(null, '', location.pathname + location.search)
    setNight(false)
  }

  return night ? (
    <Suspense fallback={<div className="fixed inset-0 bg-[#050507]" />}>
      <Night onExit={exitNight} />
    </Suspense>
  ) : (
    <Day />
  )
}
