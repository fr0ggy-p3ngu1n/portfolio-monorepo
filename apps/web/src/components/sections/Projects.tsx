import { useState, useEffect, memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createLiveStore } from '../../lib/liveStore';
import type { Project } from '@portfolio/shared';
import { useTilt } from '../../hooks/useTilt';
import { prerenderedProjects } from '../../lib/prerendered';
import { Link } from 'react-router-dom';
import ReleaseBadge from '../ReleaseBadge';
import { caseStudySlugForTitle, githubRepo } from '../../lib/contentIndex';

const TECH_NOTES = [
  {
    title: 'Gyroscope tilt model',
    body: 'Mobile tilt uses a delta-based (velocity) model rather than absolute orientation. Each deviceorientation event computes the change in gamma/beta since the last reading and accumulates into targetX/Y, clamped to ±1. A rAF loop decays the target toward zero each frame (cards spring back to flat when still) and lerps currentX/Y toward the target for smooth rendering. This means any static hold angle — phone straight up, tilted, lying in bed — reads as neutral; only active movement produces tilt. iOS requires DeviceOrientationEvent.requestPermission() from a user gesture, handled by a dedicated GyroPermission component.',
  },
  {
    title: 'Dynamic OG image (WASM pipeline)',
    body: 'GET /api/og returns a 1200×630 PNG for og:image. The pipeline: satori/standalone converts a JSX-like element tree to SVG using Inter font data fetched from jsDelivr at cold-start; @cf-wasm/resvg/workerd renders that SVG to PNG via a Rust-powered WebAssembly renderer. Both WASM binaries (yoga layout engine + resvg) are bundled at build time by Wrangler\'s CompiledWasm rule. Cloudflare Workers blocks runtime WASM compilation from raw bytes but allows instantiation of pre-compiled WebAssembly.Module objects. The yoga WASM binary is extracted from yoga-layout\'s base64-embedded bundle so its Emscripten glue code matches exactly. On any error the route issues a 302 to the static /og-image.png fallback. The page\'s own og:image is a static brand card instead (/og-image.png, versioned with ?v=), because some link-preview crawlers give up on a 1.5 s cold render and LinkedIn caches images by URL.',
  },
  {
    title: 'Audio synthesis (no audio files)',
    body: 'All game sounds are synthesized at runtime using the Web Audio API — jump blip, death sequence, milestone fanfare (C5→E5→G5→C6), and a Nazgûl shriek with LFO vibrato. AudioContext is a lazy singleton because browsers require a user gesture before audio can start. The fanfare uses an OscillatorNode sequence scheduled with audioCtx.currentTime offsets; the Nazgûl shriek layers a sawtooth oscillator with a low-frequency oscillator modulating its frequency for vibrato.',
  },
];

function TechNote() {
  const [open, setOpen] = useState(false);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  return (
    <div className="mt-5 border-t border-white/10 pt-4">
      <button
        onClick={() => { setOpen(o => !o); if (open) setExpandedIdx(null); }}
        className="flex items-center justify-between w-full text-left group cursor-pointer"
      >
        <span className="text-xs font-semibold text-tx-accent tracking-wider uppercase">Technical Notes</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="text-tx-muted text-xs"
        >
          ▾
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div className="mt-3 space-y-2">
              {TECH_NOTES.map((note, i) => (
                <div key={note.title} className="glass rounded-lg overflow-hidden">
                  <button
                    onClick={() => setExpandedIdx(expandedIdx === i ? null : i)}
                    className="flex items-center justify-between w-full px-3 py-2 text-left cursor-pointer"
                  >
                    <span className="text-xs font-medium text-tx-secondary">{note.title}</span>
                    <motion.span
                      animate={{ rotate: expandedIdx === i ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="text-tx-muted text-xs shrink-0 ml-2"
                    >
                      ▾
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {expandedIdx === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: 'easeInOut' }}
                        style={{ overflow: 'hidden' }}
                      >
                        <p className="px-3 pb-3 text-xs text-tx-muted leading-relaxed">{note.body}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const LOTR_QUOTES = [
  '"Not all those who wander are lost." — J.R.R. Tolkien',
  '"Even the smallest person can change the course of the future." — Galadriel',
  '"I will take the Ring, though I do not know the way." — Frodo Baggins',
  '"All we have to decide is what to do with the time that is given us." — Gandalf',
  '"There is some good in this world, and it\'s worth fighting for." — Samwise Gamgee',
  '"A wizard is never late, nor is he early. He arrives precisely when he means to." — Gandalf',
];

const ProjectCard = memo(function ProjectCard({ project, index, onSelect, onWizard }: {
  project: Project;
  index: number;
  onSelect: (p: Project) => void;
  onWizard: (e: React.MouseEvent) => void;
}) {
  const studySlug = caseStudySlugForTitle(project.title);
  const releaseRepo = studySlug ? githubRepo(project.repoUrl) : null;
  const { ref, onMouseMove, onMouseLeave } = useTilt();
  return (
    <motion.article
      ref={ref}
      key={project.id}
      onClick={() => onSelect(project)}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      // Vertical margin only: in the phone swipe row the next card only peeks in
      viewport={{ once: true, margin: '-80px 0px' }}
      transition={{
        duration: 0.6,
        delay: index * 0.1,
        ease: [0.21, 0.47, 0.32, 0.98],
      }}
      whileHover={{
        boxShadow: '0 24px 48px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.22), 0 0 32px rgba(236,72,153,0.55), 0 0 64px rgba(236,72,153,0.2)',
        transition: { boxShadow: { duration: 0 } },
      }}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className="glass rounded-xl overflow-hidden cursor-pointer relative flex flex-col w-full"
    >
      {/* Easter Egg J */}
      {index === 0 && (
        <button
          onClick={onWizard}
          className="absolute top-2 right-2 text-sm opacity-[0.05] hover:opacity-[0.1] transition-opacity z-10 cursor-pointer bg-transparent border-none leading-none"
          aria-label="A wizard is never late"
          tabIndex={-1}
        >
          🧙
        </button>
      )}

      {project.imageUrl && (
        <img
          src={project.imageUrl}
          alt={project.title}
          loading="lazy"
          decoding="async"
          className="w-full h-48 object-cover"
        />
      )}
      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-start justify-between mb-2 gap-2">
          <h3 className="font-semibold text-tx-primary">{project.title}</h3>
          {project.featured && (
            <span className="shrink-0 text-xs glass-accent text-pink-300 px-2 py-0.5 rounded-full">
              Featured
            </span>
          )}
        </div>
        <p className="text-sm text-tx-secondary mb-4 line-clamp-3">
          {project.description}
        </p>
        {Array.isArray(project.tags) && project.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {project.tags.map((tag) => (
              <span
                key={tag}
                className="tag text-xs text-tx-primary px-2 py-0.5 rounded-full"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
        {releaseRepo && (
          <div className="mb-3 -mt-1 empty:hidden">
            <ReleaseBadge repo={releaseRepo} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-auto">
          {studySlug && (
            <Link
              to={`/projects/${studySlug}`}
              onClick={(e) => e.stopPropagation()}
              className="text-sm font-semibold text-tx-primary hover:text-tx-accent transition-colors"
            >
              Case study →
            </Link>
          )}
          {project.demoUrl && (
            <a
              href={project.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="glass-accent px-3 py-1.5 rounded-lg text-sm font-semibold text-pink-200 hover:text-pink-100 transition-colors"
            >
              {project.demoLabel || 'Try it live'} ↗
            </a>
          )}
          {project.url && project.url !== project.demoUrl && (
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-sm text-tx-accent hover:underline"
            >
              Live site ↗
            </a>
          )}
          {project.repoUrl && (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-sm text-tx-secondary hover:underline"
            >
              GitHub ↗
            </a>
          )}
        </div>
      </div>
    </motion.article>
  );
});

// Projects are D1 rows edited in /admin; refreshed every 5 min, no reload needed
const useLiveProjects = createLiveStore<'all', Project[]>(
  () => `${import.meta.env.VITE_API_URL ?? ''}/api/projects`,
  () => prerenderedProjects(),
  { refreshMs: 5 * 60_000, revisitMs: 2 * 60_000 },
);

export default function Projects() {
  const live = useLiveProjects('all');
  const projects = live ?? [];
  const loading = live === undefined;
  const [selected, setSelected]   = useState<Project | null>(null);

  // Easter Egg J — invisible wizard modal
  const [wizardOpen, setWizardOpen]   = useState(false);
  const [wizardQuote, setWizardQuote] = useState('');

  const openWizard = (e: React.MouseEvent) => {
    e.stopPropagation();
    setWizardQuote(LOTR_QUOTES[Math.floor(Math.random() * LOTR_QUOTES.length)]);
    setWizardOpen(true);
  };

  // Work projects with nothing public to link to go in a compact list under the grid
  const featured = projects.filter((p) => p.url || p.repoUrl);
  const earlier  = projects.filter((p) => !p.url && !p.repoUrl);


  return (
    <section id="projects" className="py-20 bg-bg-surface">
      <div className="max-w-6xl mx-auto px-6">
        <motion.h2
          className="text-3xl font-bold text-tx-primary mb-3 text-center"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
        >
          Projects
        </motion.h2>
        <motion.div
          className="h-px w-12 bg-pink-500 mx-auto mb-12 rounded-full"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
        />

        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="glass rounded-xl overflow-hidden animate-pulse">
                <div className="h-48 bg-white/5" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-white/5 rounded w-2/3" />
                  <div className="h-3 bg-white/5 rounded w-full" />
                  <div className="h-3 bg-white/5 rounded w-4/5" />
                  <div className="flex gap-2 pt-1">
                    <div className="h-5 w-14 bg-white/5 rounded-full" />
                    <div className="h-5 w-16 bg-white/5 rounded-full" />
                    <div className="h-5 w-12 bg-white/5 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <p className="text-center text-tx-muted">No projects yet — check back soon!</p>
        ) : (
          <>
            {/* Phones: a swipe row. md+: centered wrap so a short last row sits in the middle */}
            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory -mx-6 px-6 pb-4 scroll-px-6 md:mx-0 md:px-0 md:pb-0 md:gap-6 md:overflow-visible md:flex-wrap md:justify-center">
              {featured.map((project, i) => (
                <div key={project.id} className="w-[85%] shrink-0 snap-start md:shrink md:w-[calc(50%-0.75rem)] lg:w-[calc((100%-3rem)/3)] flex">
                  <ProjectCard
                    project={project}
                    index={i}
                    onSelect={setSelected}
                    onWizard={openWizard}
                  />
                </div>
              ))}
            </div>
            {featured.length > 1 && (
              <p className="md:hidden mt-2 text-center text-xs text-tx-muted" aria-hidden="true">
                Swipe for more →
              </p>
            )}

            {earlier.length > 0 && (
              <motion.div
                className="mt-14 max-w-3xl mx-auto"
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.6 }}
              >
                <h3 className="text-sm font-semibold text-tx-muted uppercase tracking-wider mb-4 text-center">
                  Earlier work
                </h3>
                <ul className="glass rounded-xl divide-y divide-white/10">
                  {earlier.map((project) => (
                    <li key={project.id}>
                      <button
                        onClick={() => setSelected(project)}
                        className="w-full text-left px-5 py-4 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 cursor-pointer group"
                      >
                        <span className="font-medium text-tx-primary group-hover:text-tx-accent transition-colors sm:w-64 shrink-0">
                          {project.title}
                        </span>
                        <span className="text-sm text-tx-secondary line-clamp-1">{project.description}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </>
        )}
      </div>

      {/* Project detail modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            className="fixed inset-0 z-[9980] flex items-center justify-center p-4 bg-black/70 cursor-pointer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="glass-modal rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
              {selected.imageUrl && (
                <img
                  src={selected.imageUrl}
                  alt={selected.title}
                  className="w-full h-52 object-cover rounded-t-2xl"
                />
              )}
              <div className="p-6">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <h3 className="text-xl font-bold text-tx-primary">{selected.title}</h3>
                  <div className="flex items-center gap-2 shrink-0">
                    {selected.featured && (
                      <span className="text-xs glass-accent text-pink-300 px-2 py-0.5 rounded-full">
                        Featured
                      </span>
                    )}
                    <button
                      onClick={() => setSelected(null)}
                      className="text-tx-muted hover:text-tx-primary transition-colors text-xl leading-none cursor-pointer"
                      aria-label="Close"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <p className="text-sm text-tx-secondary leading-relaxed mb-5">
                  {selected.description}
                </p>

                {Array.isArray(selected.tags) && selected.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {selected.tags.map((tag) => (
                      <span
                        key={tag}
                        className="tag text-xs text-tx-primary px-2.5 py-1 rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {selected.title === 'Personal Portfolio' && <TechNote />}

                <div className="flex flex-wrap gap-3 pt-4 border-t border-white/10 mt-5">
                  {caseStudySlugForTitle(selected.title) && (
                    <Link
                      to={`/projects/${caseStudySlugForTitle(selected.title)}`}
                      className="glass px-4 py-2 text-tx-primary text-sm font-semibold rounded-xl hover:text-tx-accent transition-colors"
                    >
                      Read the case study →
                    </Link>
                  )}
                  {selected.demoUrl && (
                    <a
                      href={selected.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-accent px-4 py-2 text-pink-200 text-sm font-semibold rounded-xl hover:text-pink-100 transition-colors"
                    >
                      {selected.demoLabel || 'Try it live'} ↗
                    </a>
                  )}
                  {selected.url && selected.url !== selected.demoUrl && (
                    <a
                      href={selected.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${selected.demoUrl ? 'glass text-tx-secondary font-medium hover:text-white' : 'glass-accent text-pink-200 font-semibold hover:text-pink-100'} px-4 py-2 text-sm rounded-xl transition-colors`}
                    >
                      Live site ↗
                    </a>
                  )}
                  {selected.repoUrl && (
                    <a
                      href={selected.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass px-4 py-2 text-tx-secondary text-sm font-medium rounded-xl hover:text-white transition-colors"
                    >
                      GitHub ↗
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Easter Egg J — LOTR quote modal */}
      <AnimatePresence>
        {wizardOpen && (
          <motion.div
            className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/70 cursor-pointer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setWizardOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              className="glass-modal rounded-2xl p-8 max-w-sm mx-6 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-5xl mb-4 select-none">🧙</div>
              <p className="font-serif text-tx-gold text-lg leading-relaxed">
                {wizardQuote}
              </p>
              <button
                onClick={() => setWizardOpen(false)}
                className="mt-6 text-xs text-tx-muted hover:text-tx-secondary transition-colors cursor-pointer"
              >
                — Close —
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
