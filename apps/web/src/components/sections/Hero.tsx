import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { smoothScrollTo } from '../../lib/smoothScroll';
import type { NowData, NowItem } from '@portfolio/shared';
import Portrait from '../Portrait';
import { RESUME_URL } from '../../lib/api';
import { createLiveStore } from '../../lib/liveStore';
import { prerenderedNow } from '../../lib/prerendered';
import { nowMonth } from '../../lib/nowMonth';

const NAME_WORDS = ['Matthew', 'Sullivan'];

const ROLES = [
  'Lead Full Stack Developer',
  'Platform Engineer',
  'iOS Developer',
  'Accessibility Engineer',
  'Embedded Systems Developer',
];

// What's on the go right now. Edited in the admin dashboard (GET/PUT /api/now)
// and baked in at build time; this copy is only a fallback if both fail.
const FALLBACK_NOW: NowData = { updatedAt: '2026-12-29T00:00:00.000Z', items: [
  { label: 'Leading',       before: 'the Pro Applications team at ', link: { href: 'https://www.ehma.ai/', text: 'EHMA.ai' } },
  { label: 'Shipping',      link: { href: 'https://sproutaac.org', text: 'Sprout AAC' }, after: ': v0.2.0 is out on macOS with backup, word suggestions and easier editing; v0.3 (board sharing) is next' },
  { label: 'Just launched', link: { href: 'https://theredactedrecords.com', text: 'Redacted Records' }, after: ', a booking site for a Phoenix mixing engineer' },
  { label: 'Polishing',     link: { href: 'https://clearpathext.com', text: 'ClearPath' }, after: ': an accessibility pass before it goes into the browser stores' },
] satisfies NowItem[] };

// wAve, since I started on it (numbers match LinkedIn and the resume)
const HERO_STATS = [
  { value: '$13M+', label: 'yearly sales on a platform I co-own' },
  { value: '14 → 2', label: 'engineers, replacing an outsourced team' },
  { value: '57x', label: 'faster API (18s → 316ms)' },
];

// Edited in /admin; picked up within a couple of minutes, no reload needed
const useLiveNow = createLiveStore<'now', NowData>(
  () => `${import.meta.env.VITE_API_URL ?? ''}/api/now`,
  () => prerenderedNow(),
  { refreshMs: 2 * 60_000, revisitMs: 60_000 },
);

function NowCard() {
  const now = useLiveNow('now') ?? FALLBACK_NOW;

  return (
    <motion.aside
      className="glass rounded-2xl p-6 w-full max-w-md lg:max-w-none"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 1.05, ease: [0.21, 0.47, 0.32, 0.98] }}
      aria-labelledby="now-heading"
    >
      <div className="flex items-center justify-between mb-5">
        <h2 id="now-heading" className="flex items-center gap-2 text-sm font-semibold text-tx-primary tracking-wide uppercase">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-pink-500 opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-pink-500" />
          </span>
          Now
        </h2>
        <span className="text-xs text-tx-muted">Updated {nowMonth(now.updatedAt)}</span>
      </div>
      <ul className="space-y-4">
        {now.items.map((item, i) => (
          <li key={`${i}-${item.label}`}>
            <p className="text-xs font-mono text-tx-accent mb-0.5">{item.label}</p>
            <p className="text-sm text-tx-secondary leading-relaxed">
              {item.before}
              <a href={item.link.href} target="_blank" rel="noopener noreferrer" className="text-tx-primary font-medium hover:text-tx-accent transition-colors">
                {item.link.text}
              </a>
              {item.after}
            </p>
          </li>
        ))}
      </ul>
    </motion.aside>
  );
}

function useTypewriter(words: string[], speed = 70, pause = 1800, deleteSpeed = 38) {
  const [display, setDisplay] = useState('');
  const [phase, setPhase] = useState<'typing' | 'pausing' | 'deleting'>('typing');
  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    const word = words[wordIdx];
    let timeout: ReturnType<typeof setTimeout>;

    if (phase === 'typing') {
      if (display.length < word.length) {
        timeout = setTimeout(() => setDisplay(word.slice(0, display.length + 1)), speed);
      } else {
        timeout = setTimeout(() => setPhase('pausing'), pause);
      }
    } else if (phase === 'pausing') {
      timeout = setTimeout(() => setPhase('deleting'), 0);
    } else {
      if (display.length > 0) {
        timeout = setTimeout(() => setDisplay(display.slice(0, -1)), deleteSpeed);
      } else {
        setWordIdx((i) => (i + 1) % words.length);
        setPhase('typing');
      }
    }

    return () => clearTimeout(timeout);
  }, [display, phase, wordIdx, words, speed, pause, deleteSpeed]);

  return display;
}

type CtaLink = {
  label: string;
  primary?: boolean;
  section?: string;
  href?: string;
  download?: string; // filename; same-tab download instead of a new tab
};

const LINKS: CtaLink[] = [
  { label: 'Download resume', href: RESUME_URL, download: 'Matthew Sullivan - Resume.pdf', primary: true },
  { label: 'Get in touch',    section: 'contact' },
  { label: 'LinkedIn ↗',      href: 'https://www.linkedin.com/in/mlsulli' },
];


export default function Hero() {
  const role = useTypewriter(ROLES);

  return (
    <section
      className="relative overflow-hidden min-h-[88vh] flex items-center bg-bg-base"
    >
      {/* Animated dot-grid background */}
      <div
        className="absolute inset-0 -z-10 animate-dot-drift"
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(236,72,153,0.18) 1.5px, transparent 1.5px)',
          backgroundSize: '28px 28px',
        }}
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-bg-base/60 via-transparent to-bg-base" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-bg-base/70 via-transparent to-bg-base/70" />

      {/* Content */}
      <motion.div
        className="max-w-6xl mx-auto px-6 py-14 sm:py-24 md:py-32 w-full grid gap-8 sm:gap-12 lg:gap-y-0 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[1fr_auto_auto_1fr] lg:items-center"
      >
        {/* Phones: portrait first. Desktop: portrait and Now card stacked and
            centred together in the right column (rows 2–3; rows 1 and 4 absorb
            the extra height) */}
        <div className="lg:col-start-2 lg:row-start-2 lg:mb-3">
          <Portrait />
        </div>

        <div className="max-w-3xl lg:col-start-1 lg:row-start-1 lg:row-span-4">

          <motion.p
            className="text-lg font-medium text-tx-secondary mb-3 tracking-wide"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            Hi, I&apos;m
          </motion.p>

          <h1 className="text-6xl md:text-7xl font-bold mb-6 leading-tight flex flex-wrap gap-x-4">
            {NAME_WORDS.map((word, i) => (
              <motion.span
                key={word}
                className="inline-block"
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.7,
                  delay: 0.2 + i * 0.18,
                  ease: [0.21, 0.47, 0.32, 0.98],
                }}
              >
                <span className="name-gradient bg-clip-text text-transparent animate-gradient-sweep">
                  {word}
                </span>
              </motion.span>
            ))}
          </h1>

          <motion.p
            className="text-lg font-mono text-tx-accent mb-6 h-7"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.56 }}
          >
            {role}
            <span className="animate-blink ml-0.5">|</span>
          </motion.p>

          {/* The bio is the page's largest text (its LCP element), so it fades
              in with CSS from first paint rather than waiting for JavaScript;
              .hero-bio starts at 1% opacity, which browsers count as painted */}
          <div className="hero-bio mb-10 space-y-5">
            <p className="text-xl md:text-2xl text-tx-primary leading-snug font-medium">
              I started out writing C for networking hardware, where mistakes don&apos;t get
              forgiven. I still build software that way.
            </p>
            <p className="text-lg text-tx-secondary leading-relaxed">
              Today I lead the Pro Applications team at{' '}
              <a
                href="https://www.ehma.ai/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-tx-accent underline decoration-pink-500/40 underline-offset-4 hover:decoration-current transition-colors"
              >
                EHMA.ai
              </a>
              , building wAve, a solar sales platform that&apos;s moved tens of millions of
              dollars, and EHMA Pro, our new B2B platform. I still write a lot of the code, but
              mostly I decide what we build and make sure it&apos;s built well.
            </p>
            <ul className="grid grid-cols-3 gap-3 max-w-xl" aria-label="wAve, since I started">
              {HERO_STATS.map((stat) => (
                <li key={stat.label} className="glass rounded-xl px-3 py-3">
                  <p className="font-mono text-lg md:text-xl font-bold text-tx-primary leading-tight">{stat.value}</p>
                  <p className="text-xs text-tx-muted leading-snug mt-1">{stat.label}</p>
                </li>
              ))}
            </ul>
            <p className="text-lg text-tx-secondary leading-relaxed">
              Outside work I&apos;m building{' '}
              <a
                href="https://sproutaac.org"
                target="_blank"
                rel="noopener noreferrer"
                className="text-tx-accent underline decoration-pink-500/40 underline-offset-4 hover:decoration-current transition-colors"
              >
                Sprout AAC
              </a>
              , a free, open-source communication app for kids. The commercial ones cost up to
              $250; I think that&apos;s wrong. I take on side projects too, so if you&apos;re
              building something, reach out.
            </p>
          </div>

          <motion.div
            className="flex flex-wrap gap-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.9 }}
          >
            {LINKS.map(({ label, primary, section, href, download }) =>
              href ? (
                <motion.a
                  key={label}
                  href={href}
                  {...(download ? { download } : { target: '_blank', rel: 'noopener noreferrer' })}
                  whileHover={{
                    boxShadow: primary
                      ? '0 0 28px rgba(236,72,153,0.6), 0 0 56px rgba(236,72,153,0.2)'
                      : '0 0 24px rgba(255,255,255,0.1), inset 0 1px 0 rgba(255,255,255,0.25)',
                    transition: { boxShadow: { duration: 0 } },
                  }}
                  whileTap={{ scale: 0.97 }}
                  className={
                    primary
                      ? 'glass-accent px-6 py-3 text-pink-200 font-semibold rounded-xl hover:text-pink-100 transition-colors'
                      : 'glass px-6 py-3 text-tx-primary font-medium rounded-xl hover:text-white transition-colors'
                  }
                >
                  {label}
                </motion.a>
              ) : (
                <motion.button
                  key={label}
                  onClick={() => smoothScrollTo(section!)}
                  whileHover={{
                    boxShadow: primary
                      ? '0 0 28px rgba(236,72,153,0.6), 0 0 56px rgba(236,72,153,0.2)'
                      : '0 0 24px rgba(255,255,255,0.1), inset 0 1px 0 rgba(255,255,255,0.25)',
                    transition: { boxShadow: { duration: 0 } },
                  }}
                  whileTap={{ scale: 0.97 }}
                  className={
                    primary
                      ? 'glass-accent px-6 py-3 text-pink-200 font-semibold rounded-xl hover:text-pink-100 transition-colors'
                      : 'glass px-6 py-3 text-tx-primary font-medium rounded-xl hover:text-white transition-colors'
                  }
                >
                  {label}
                </motion.button>
              )
            )}
          </motion.div>
        </div>

        <div className="lg:col-start-2 lg:row-start-3">
          <NowCard />
        </div>
      </motion.div>

      {/* Scroll indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 0.8 }}
      >
        <motion.div
          className="w-px h-10 bg-pink-700 origin-top"
          animate={{ scaleY: [0, 1, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.div>
    </section>
  );
}
