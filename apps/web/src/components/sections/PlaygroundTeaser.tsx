import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const DEMOS = [
  { title: 'Card maker', text: 'Design a link-preview card, rendered live on Cloudflare Workers.' },
  { title: 'LED panel', text: 'C compiled to WebAssembly, driving a virtual LED matrix.' },
  { title: 'GitHub activity', text: 'Every commit across my public repos, refreshed every few minutes.' },
  { title: 'Typing speed', text: 'My Monkeytype personal bests, pulled live through the API.' },
  { title: 'Listening', text: 'What I\'m playing right now, live from Last.fm.' },
  { title: 'Gaming', text: 'Steam hours, recent games and achievements, plus my PlayStation trophies.' },
];

// Homepage stand-in for the Playground, which now has its own page
export default function PlaygroundTeaser() {
  return (
    <section id="playground" className="bg-bg-surface py-16">
      <div className="max-w-6xl mx-auto px-6">
        <motion.div
          className="glass rounded-2xl p-6 md:p-8"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px 0px' }}
          transition={{ duration: 0.6 }}
        >
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
            <div className="max-w-xl">
              <p className="text-xs font-mono text-tx-accent/80 mb-1">Playground</p>
              <h2 className="text-2xl font-bold text-tx-primary mb-2">Try the stack live</h2>
              <p className="text-sm text-tx-secondary leading-relaxed">
                Small demos running on the same stack as this site, plus live stats from the server that answered you.
              </p>
            </div>
            <Link
              to="/playground"
              className="glass-accent self-start md:self-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-pink-200 hover:text-pink-100 transition-colors whitespace-nowrap"
            >
              Open the Playground →
            </Link>
          </div>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {DEMOS.map((d) => (
              <li key={d.title} className="rounded-xl border border-bd-primary p-4">
                <p className="text-sm font-semibold text-tx-primary mb-1">{d.title}</p>
                <p className="text-sm text-tx-secondary leading-relaxed">{d.text}</p>
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}
