import { useEffect, type ReactNode } from 'react';
import Header from './Header';
import Footer from './Footer';
import PageTransition from './PageTransition';
import BackHome from './BackHome';

// Layout for every page other than the homepage: header, page fade-in,
// Back to home at the top and bottom, footer, and the tab title.
export default function PageShell({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = `${title} · Matthew Sullivan`;
  }, [title]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <PageTransition>
        <div className="pt-8">
          <BackHome />
        </div>
        {children}
        <div className="pb-16">
          <BackHome />
        </div>
      </PageTransition>
      <Footer />
    </div>
  );
}
