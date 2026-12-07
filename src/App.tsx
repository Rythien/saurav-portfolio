import HeroSection from './sections/HeroSection'
import AboutSection from './sections/AboutSection'
import ServicesSection from './sections/ServicesSection'
import ProjectsSection from './sections/ProjectsSection'
import ContactSection from './sections/ContactSection'
import Footer from './sections/Footer'
import CursorGlow from './components/CursorGlow'
import Header from './components/Header'
import Preloader from './components/Preloader'
import { useVelocitySkew } from './lib/useVelocitySkew'

export default function App() {
  useVelocitySkew()

  return (
    <>
      <Preloader />
      <Header />
      <CursorGlow />
      <main className="relative">
        <HeroSection />
        <AboutSection />
        <ServicesSection />
        <ProjectsSection />
        <ContactSection />
      </main>
      <Footer />
    </>
  )
}
