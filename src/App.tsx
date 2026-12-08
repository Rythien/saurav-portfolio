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
          Chapters 02-04: PAPER IS THE REST STATE. Each chapter opens on paper (its head, then its
          content) and closes on ONE red statement, verbatim from profile.ts; the next chapter wipes
          back to paper. No paper → red → blue triple: blue stays chapter 01's detail surface.
        */}
        {/* CHAPTER 02 · BY DAY: the role, the about text, the toolkit. Closes on subRole's first clause */}
        <Layer as="div" surface="paper">
          <ChapterHead index={1} id="by-day" />
          <AboutSection />
          <ServicesSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text="Securing networks by [day]." />
        </Layer>
        {/* CHAPTER 03 · BY NIGHT: his photos, then the work (the pinned track). Closes on subRole's second clause */}
        <Layer as="div" surface="paper">
          <ChapterHead index={2} id="by-night" />
          <PhotoBand />
          <ProjectsSection />
        </Layer>
        <Layer as="div" surface="red">
          <RedStatement text="Building cafe websites and playing guitar by [night]." />
        </Layer>
        {/* Chapter 04 is not built yet: the remaining section on one paper layer */}
        <Layer as="div" surface="paper">
          <ContactSection />
        </Layer>
      </main>
      <Footer />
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
