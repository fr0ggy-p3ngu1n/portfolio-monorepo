import { useEffect, type ReactNode } from 'react';
import Header from './Header';
import Footer from './Footer';
import PageTransition from './PageTransition';
import BackHome from './BackHome';

// Layout for every page other than the homepage: header, page fade-in,
// Back to home at the top and bottom, footer, and the tab title.
export default function PageShell({
  title,
  children,
  back,
}: {
  title: string;
  children: ReactNode;
  back?: { to: string; label: string };
}) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = `${title} · Matthew Sullivan`;
  }, [title]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <PageTransition>
        <div className="pt-8">
          <BackHome {...back} />
        </div>
        {children}
        <div className="pb-16">
          <BackHome {...back} />
        </div>
      </PageTransition>
      <Footer />
    </div>
  );
}
