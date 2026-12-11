import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

type Role = {
  title: string;
  period?: string;
  bullets: string[];
};

type Job = {
  company: string;
  location: string;
  period: string;
  url?: string;
  roles: Role[];
};

const JOBS: Job[] = [
  {
    company: 'EHMA.ai',
    location: 'Tempe, AZ',
    period: 'January 2026 – Present',
    url: 'https://www.ehma.ai/',
    roles: [
      {
        title: 'Lead Full Stack Developer',
        period: 'November 2026 – Present',
        bullets: [
          'Lead the Pro Applications team, which builds wAve, our solar sales platform, and EHMA Pro, our new B2B platform: the software our sales and operations teams use every day.',
          'Decide what the team builds and when, talk through designs before work starts, and review the work that ships.',
          'Still hands-on: I write a good share of the code myself.',
          'Work directly with the people who use what we build, so that when something breaks or slows them down we fix the cause, not the symptom.',
          'Report on the team\'s work to leadership each week: what shipped, what\'s at risk, and what we need from them.',
        ],
      },
      {
        title: 'Full Stack Developer',
        period: 'January 2026 – November 2026',
        bullets: [
          'Built and owned wAve with one other engineer, replacing a 14-person outsourced team.',
          'Took the platform from zero tests and silent failures to 100% test coverage while still shipping features.',
          'Cut median API response time from 18 seconds to 316ms, and polygon queries from 33 seconds to 279ms (over 100× faster).',
          'Moved 556K leads and 1,550 users from MongoDB Atlas to Azure Cosmos DB vCore with no downtime.',
          'Set up CI/CD across four repos (backend, frontend, mobile and the HR portal), with checks that block a merge until they pass.',
          'Built an automated TestFlight pipeline from scratch and used it to ship iOS releases 1.9.3 through 1.9.5.',
          'Led an overhaul of how we store personal data: envelope encryption with Azure Key Vault (AES-256 / RSA-2048), and no sensitive data left in plaintext.',
          'Built monitoring and alerting from the ground up, covering 3 Azure Function Apps and reporting into 6 Slack channels.',
          'Built a persistent Claude Code memory system: 75 files and about 5,500 lines of what the team knows about the codebase.',
        ],
      },
    ],
  },
  {
    company: 'Ciena',
    location: 'Gilbert, AZ',
    period: 'January 2023 – September 2025',
    url: 'https://www.ciena.com',
    roles: [
      {
        title: 'Embedded Software Engineer I',
        bullets: [
          'Kept the Tibit Salesforce implementation running and supported through the early stages of the acquisition.',
          'Gave presentations on how the Tibit Salesforce org was designed, and why.',
          'Helped merge the Tibit Salesforce instances into Ciena\'s.',
          'Led knowledge-transfer sessions on the product branding stations.',
          'Wrote the technical documentation for the branding station\'s tech stack.',
          'Helped deploy manufacturing stations at Ciena offices remotely.',
        ],
      },
      {
        title: 'SQA Developer',
        bullets: [
          'Wrote test plans laying out how products and features would be tested.',
          'Led reviews of test plans for new features.',
          'Helped move test execution tracking from JIRA to TestRail.',
          'Maintained TestRail reporting across multiple test environments.',
          'Tracked, tested and closed bugs in JIRA.',
          'Tested traffic packet distribution, loss prevention and load balancing at the feature level.',
          'Ran install, upgrade and downgrade testing for all five Tibit/Ciena software products.',
        ],
      },
    ],
  },
  {
    company: 'Tibit Communications',
    location: 'Gilbert, AZ',
    period: 'October 2021 – January 2023',
    url: 'https://www.ciena.com/products/interconnects/tibit-technologies',
    roles: [
      {
        title: 'Manufacturing Software Engineer',
        bullets: [
          'Led Salesforce development and administration, and built custom Lightning components for product tracking and customer fulfillment.',
          'Wrote SOQL and Python scripts that pulled Salesforce data into manufacturing applications.',
          'Built and deployed integrations between Salesforce and several Tibit software suites.',
          'Built and maintained the branding station for Tibit MicroPlug OLTs and ONUs, talking to devices over UART and I2C through a 16-port board.',
          'Programmed FPGAs for MicroPlug units.',
          'Rewrote the station from C to Python and added 16-port support, increasing throughput 16×.',
          'Helped ship thousands of OLTs and ONUs to customers around the world.',
        ],
      },
    ],
  },
];

// Older roles fold to one line so the section stays short. The bullets stay in
// the page (collapsed with a grid-rows transition), so crawlers still see them.
function RoleBlock({ role, open, onToggle, delay }: { role: Role; open: boolean; onToggle: () => void; delay: number }) {
  const bodyId = `role-${role.title.replace(/\W+/g, '-').toLowerCase()}-${(role.period ?? '').replace(/\W+/g, '')}`;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={bodyId}
        className="group w-full text-left flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 cursor-pointer"
      >
        <h4 className="text-[15px] font-semibold text-tx-primary group-hover:text-tx-accent transition-colors">{role.title}</h4>
        {role.period && <span className="text-xs text-tx-muted">{role.period}</span>}
        <span className="ml-auto text-xs text-tx-muted group-hover:text-tx-accent transition-colors flex items-center gap-1">
          {open ? 'Hide' : `${role.bullets.length} highlights`}
          <svg className={`w-3.5 h-3.5 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </span>
      </button>
      <div
        id={bodyId}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
        aria-hidden={!open}
      >
        <div className="overflow-hidden">
          <ul className="space-y-2 border-l border-bd-primary pl-4 mt-1 mb-3">
            {role.bullets.map((b, i) => (
              <li key={i} className="flex gap-2.5 text-sm text-tx-secondary leading-relaxed">
                <span className="mt-[7px] shrink-0 w-1.5 h-1.5 rounded-full bg-pink-700" />
                {b}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </motion.div>
  );
}

// Keys are "jobIndex-roleIndex". Bump the version if the job list is reordered.
const OPEN_ROLES_KEY = 'experience-open-roles-v1';

function readOpenRoles(): Set<string> {
  try {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(OPEN_ROLES_KEY) : null;
    const keys = saved ? (JSON.parse(saved) as unknown) : null;
    if (Array.isArray(keys) && keys.every((k) => typeof k === 'string')) return new Set(keys);
  } catch {
    // unreadable or blocked storage: fall back to the default
  }
  return new Set(['0-0']);
}

export default function Experience() {
  // Only the current role starts open; after that, this browser remembers
  // which roles you opened or closed
  const [open, setOpen] = useState<Set<string>>(readOpenRoles);
  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        localStorage.setItem(OPEN_ROLES_KEY, JSON.stringify([...next]));
      } catch {
        // storage blocked (private mode etc.): still works, just not remembered
      }
      return next;
    });
  const timelineRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ['start 0.85', 'end 0.5'],
  });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="experience" className="py-20 bg-bg-base">
      <div className="max-w-4xl mx-auto px-6">
        <motion.h2
          className="text-3xl font-bold text-tx-primary mb-3 text-center"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
        >
          Work Experience
        </motion.h2>
        <motion.div
          className="h-px w-12 bg-pink-500 mx-auto mb-10 rounded-full"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
        />

        <div ref={timelineRef} className="relative">
          {/* Static track */}
          <div className="absolute left-0 top-2 bottom-2 w-px bg-bd-primary hidden md:block" />

          {/* Scroll-driven fill — fills as you scroll through the section */}
          <motion.div
            className="absolute left-0 top-2 bottom-2 w-px bg-pink-500 hidden md:block origin-top"
            style={{ scaleY }}
          />

          <div className="space-y-8">
            {JOBS.map((job, jobIndex) => (
              <motion.div
                key={job.company + job.period}
                className="md:pl-8 relative"
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{
                  duration: 0.6,
                  delay: jobIndex * 0.08,
                  ease: [0.21, 0.47, 0.32, 0.98],
                }}
              >
                {/* Dot on the timeline; the current job's glows */}
                <span
                  aria-hidden="true"
                  className={`hidden md:block absolute -left-[5px] top-[9px] w-[11px] h-[11px] rounded-full border-2 ${
                    jobIndex === 0
                      ? 'bg-pink-500 border-pink-300 shadow-[0_0_12px_rgba(236,72,153,0.7)]'
                      : 'bg-bg-base border-bd-primary'
                  }`}
                />

                {/* Company header: name and place left, dates right */}
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <h3 className="text-lg font-bold text-tx-primary">
                      {job.url ? (
                        <a
                          href={job.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-tx-accent transition-colors"
                        >
                          {job.company} ↗
                        </a>
                      ) : (
                        job.company
                      )}
                    </h3>
                    <span className="text-tx-muted text-sm">{job.location}</span>
                  </div>
                  <p className="text-sm text-tx-accent font-medium">{job.period}</p>
                </div>

                {/* Roles */}
                <div className="divide-y divide-bd-secondary border-y border-bd-secondary">
                  {job.roles.map((role, roleIndex) => (
                    <RoleBlock
                      key={role.title}
                      role={role}
                      open={open.has(`${jobIndex}-${roleIndex}`)}
                      onToggle={() => toggle(`${jobIndex}-${roleIndex}`)}
                      delay={jobIndex * 0.08 + roleIndex * 0.06}
                    />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Education, folded in from its own section */}
        <motion.div
          id="education"
          className="mt-8 md:ml-8 glass rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4 scroll-mt-24"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5 }}
        >
          <img src="/asu-logo.svg" alt="Arizona State University logo" className="w-24 h-14 object-contain shrink-0" />
          <div className="flex-1">
            <p className="text-xs font-mono text-tx-accent/80 mb-0.5">Education</p>
            <h3 className="font-semibold text-tx-primary">B.S. Software Engineering</h3>
            <p className="text-sm text-tx-secondary">Arizona State University, Polytechnic Campus</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['3.8 GPA', 'High Honors', 'Honor Roll'].map((h) => (
              <span key={h} className="tag text-xs text-tx-primary px-2.5 py-1 rounded-full">{h}</span>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
