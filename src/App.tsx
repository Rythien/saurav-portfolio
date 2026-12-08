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
import { scrollState } from './lib/scroll'
import { useVelocitySkew } from './lib/useVelocitySkew'

// NIGHT is its own chunk: the DAY bundle does not carry the game.
const Night = lazy(() => import('./night/Night'))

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
          <ChapterTitle id="groundwork" index={0} statement="Same [mindset] on both sides." />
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
          <ChapterHead index={1} id="by-day" />
          <AboutSection />
        </Layer>
        <Layer as="div" surface="blue">
          <ServicesSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text="Securing [networks]." />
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
          <RedStatement text="Building cafe websites and playing [guitar]." />
        </Layer>
        {/* CHAPTER 04 · AFTER HOURS: the handoff on paper, one red statement (the whole heroTagline:
            a question, then the invitation), then the single descent into night: NIGHT SET and the footer */}
        <Layer as="div" surface="paper">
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
