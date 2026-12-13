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
import { ChipRow, type ChipSpec } from './components/Chip'
import { PHOTOS, PLATES } from './photos'
import { scrollState } from './lib/scroll'
import { useVelocitySkew } from './lib/useVelocitySkew'

// NIGHT is its own chunk: the DAY bundle does not carry the game.
const Night = lazy(() => import('./night/Night'))

/**
 * CHIPS (components/Chip.tsx): framed thumbnails, 15-20vw, in rows of their own between blocks (they take
 * layout space, so they never cover text). size is the vw fraction, x the left edge across the column's
 * free width, y the stagger as a fraction of the row's largest chip. Every non-plate photo is a chip,
 * once each: the dominant class is limited by the photos there are (chapter 03 has none: its band already
 * carries p04, p06 and p07). The two content figures (Education, About) are mounted at chip size too.
 */
const CHIPS: Record<string, ChipSpec[]> = {
  /** 01 GROUNDWORK, after the degrees, on black: paper mounts. */
  groundwork: [
    { photo: PHOTOS.purpleLeds, size: 0.17, x: 0.12, y: 0 },
    { photo: PHOTOS.letterbox, size: 0.15, x: 0.78, y: 0.55 },
  ],
  /** 02 BY DAY, between the chapter title and About, on paper: ink mount. */
  byDay: [{ photo: PHOTOS.kitchen, size: 0.2, x: 0.7, y: 0 }],
  /** 04 AFTER HOURS, after Contact, on paper: ink mount. */
  afterHours: [{ photo: PHOTOS.handsWood, size: 0.18, x: 0.2, y: 0 }],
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
        <Layer as="div" surface="red" reveal={0}>
          <ChapterTitle id="groundwork" index={0} statement="Same [mindset] on both sides." plate={PLATES.groundwork} />
        </Layer>
        <Layer as="div" surface="slate">
          <Education />
          <ChipRow chips={CHIPS.groundwork} />
        </Layer>
        {/*
          Chapters 02-04: PAPER IS THE REST STATE, punctuated by TWO colours. Each chapter opens on
          paper (its head, then its prose); slate carries its detail (02's disciplines, 03's pinned
          work); ONE red statement, verbatim from profile.ts, closes it; the next chapter wipes back
          to paper. Chapter 04 has no slate detail: it closes into night instead.
        */}
        {/* CHAPTER 02 · BY DAY: the role, the about text, the toolkit. Closes on subRole's first clause */}
        <Layer as="div" surface="paper" reveal={1}>
          <ChapterHead index={1} id="by-day" />
          <ChipRow chips={CHIPS.byDay} />
          <AboutSection />
        </Layer>
        <Layer as="div" surface="slate">
          <ServicesSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text="Securing [networks]." plate={PLATES.byDay} />
        </Layer>
        {/* CHAPTER 03 · BY NIGHT: his photos, then the work (the pinned track). Closes on subRole's second clause */}
        <Layer as="div" surface="paper" reveal={2}>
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
        <Layer as="div" surface="paper" reveal={3}>
          <ChapterHead index={3} id="after-hours" />
          <ContactSection />
          <ChipRow chips={CHIPS.afterHours} />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement fitViewport text={['Have you ever heard the silence spill its darkest secret?', 'Stick around and [find out].']} />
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
