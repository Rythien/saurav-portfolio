import { useEffect } from 'react'
import HeroSection from './sections/HeroSection'
import MarqueeSection from './sections/MarqueeSection'
import AboutSection from './sections/AboutSection'
import ServicesSection from './sections/ServicesSection'
import ProjectsSection from './sections/ProjectsSection'
import CursorGlow from './components/CursorGlow'
import Header from './components/Header'
import Preloader from './components/Preloader'
import { initScroll } from './lib/scroll'

export default function App() {
  useEffect(() => initScroll(), [])

  return (
    <>
      <Preloader />
      <Header />
      <CursorGlow />
      <main className="relative">
        <HeroSection />
        {/* Below: pre-rework sections, restyled in A2 */}
        <div className="bg-ink font-body text-fg">
          <MarqueeSection />
          <AboutSection />
          <ServicesSection />
          <ProjectsSection />
        </div>
      </main>
    </>
  )
}
