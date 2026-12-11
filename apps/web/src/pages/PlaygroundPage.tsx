import { useEffect } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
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
      <main className="flex-1">
        <Playground />
        <div className="pt-4 bg-bg-base">
          <LiveStatus />
        </div>
      </main>
      <Footer />
    </div>
  );
}
