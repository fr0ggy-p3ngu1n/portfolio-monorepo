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
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = 'Playground · Matthew Sullivan';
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
        <div className="bg-bg-base pb-16">
          <BackHome />
        </div>
      </PageTransition>
      <Footer />
    </div>
  );
}
