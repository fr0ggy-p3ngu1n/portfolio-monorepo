import { useEffect } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import PageTransition from '../components/layout/PageTransition';
import BackHome from '../components/layout/BackHome';
import Playground from '../components/sections/Playground';
import LiveStatus from '../components/sections/LiveStatus';

// The live demos and the "This site, right now" card, moved off the homepage
// to keep it short. The homepage links here from a teaser card.
export default function PlaygroundPage() {
  useEffect(() => {
    document.title = 'Playground · Matthew Sullivan';
    // Links like /playground#activity land on that card, once the page
    // transition has laid it out; otherwise start at the top
    const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
    if (!target) { window.scrollTo({ top: 0, behavior: 'instant' }); return; }
    const t = window.setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <PageTransition>
        <div className="bg-bg-surface pt-8">
          <BackHome />
        </div>
        <Playground />
        <div className="pt-20 bg-bg-base">
          <LiveStatus />
        </div>
      </PageTransition>
      <Footer />
    </div>
  );
}
