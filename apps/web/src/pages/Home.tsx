import { useEffect } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import PageTransition from '../components/layout/PageTransition';
import Hero from '../components/sections/Hero';
import AboutMe from '../components/sections/AboutMe';
import Experience from '../components/sections/Experience';
import Shipping from '../components/sections/Shipping';
import Projects from '../components/sections/Projects';
import Skills from '../components/sections/Skills';
import PlaygroundTeaser from '../components/sections/PlaygroundTeaser';
import Contact from '../components/sections/Contact';

export default function Home() {
  useEffect(() => {
    document.title = 'Matthew Sullivan | Software Engineer';
    // Arriving from another page's nav (e.g. /#projects from /playground)
    const id = window.location.hash.slice(1);
    const el = id ? document.getElementById(id) : null;
    if (el) el.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <PageTransition>
        <Hero />
        <Experience />
        <Shipping />
        <Projects />
        <Skills />
        <PlaygroundTeaser />
        <AboutMe />
        <Contact />
      </PageTransition>
      <Footer />
    </div>
  );
}
