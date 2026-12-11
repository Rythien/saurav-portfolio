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
 * CHIPS (components/Chip.tsx): 150–210 px, varied, alternating sides down the page (right, left, right).
 * x is the left edge as a fraction of the page column, y the top as a fraction of the layer. A chip at
 * 0.75× peaks at ±(1/0.75 − 1) × (half a viewport + half its size): ±185 px for 210 at 900 tall, so it
 * needs its size plus ~370–400 px of clear height. Every position is inside a zone that is clear of
 * text, media and rules at 1280, 1440 AND 1920; scripts/check-photos.cjs asserts the result.
 *
 * Where nothing fits at 150 (decided 2026-12-11, named on every check run): chapters 01 and 03 (Education
 * is dense and ruled; 03 has the band), Services, and chapter 02's LEFT margin (the About photo and its
 * statement). So chapter 02 holds one chip, on the right; a second there would stack on the same edge.
 */
const CHIPS: Record<string, ChipSpec[]> = {
  /** 02 BY DAY, the paper About layer: right of the chapter title and the about statement. */
  byDay: [{ photo: PHOTOS.kitchen, size: 195, x: 0.9, y: 0.165 }],
  /** 04 AFTER HOURS, the paper Contact layer: left, then right, of the centred contact block. */
  afterHours: [
    { photo: PHOTOS.purpleLeds, size: 165, x: 0.04, y: 0.56 },
    { photo: PHOTOS.handsWood, size: 210, x: 0.98, y: 0.36 },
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
        {/* CHAPTER 01 · GROUNDWORK: paper → red (statement only) → slate. docs/section-map.md */}
        {/* the hero is two layers: paper (BY DAY) and night (BY NIGHT, entered by its own static tear) */}
        <HeroSection />
        <Layer as="div" surface="red">
          <ChapterTitle id="groundwork" index={0} statement="Same [mindset] on both sides." plate={PLATES.groundwork} />
        </Layer>
        <Layer as="div" surface="slate">
          <Education />
        </Layer>
        {/*
          Chapters 02-04: PAPER IS THE REST STATE, punctuated by TWO colours. Each chapter opens on
          paper (its head, then its prose); slate carries its detail (02's disciplines, 03's pinned
          work); ONE red statement, verbatim from profile.ts, closes it; the next chapter wipes back
          to paper. Chapter 04 has no slate detail: it closes into night instead.
        */}
        {/* CHAPTER 02 · BY DAY: the role, the about text, the toolkit. Closes on subRole's first clause */}
        <Layer as="div" surface="paper">
          <Chips chips={CHIPS.byDay} />
          <ChapterHead index={1} id="by-day" />
          <AboutSection />
        </Layer>
        <Layer as="div" surface="slate">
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
        <Layer as="div" surface="slate">
          <ProjectsSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text="Building cafe websites and playing [guitar]." plate={PLATES.byNight} />
        </Layer>
        {/* CHAPTER 04 · AFTER HOURS: the handoff on paper, one red statement (the whole heroTagline:
            a question, then the invitation), then night: NIGHT SET (the hand-off into the game) and the footer */}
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
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <Night onExit={exitNight} />
    </Suspense>
  ) : (
    <Day />
  )
}
