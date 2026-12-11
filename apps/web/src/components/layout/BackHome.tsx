import { Link } from 'react-router-dom';

// Back link for pages other than the homepage, shown at the top and bottom.
// Defaults to home; nested pages pass their parent (a note goes back to Notes).
export default function BackHome({
  className = '',
  to = '/',
  label = 'Back to home',
}: { className?: string; to?: string; label?: string }) {
  return (
    <div className={`max-w-6xl mx-auto px-6 ${className}`}>
      <Link
        to={to}
        className="group inline-flex items-center gap-2 glass px-4 py-2 rounded-xl text-sm font-medium text-tx-secondary hover:text-tx-primary transition-colors"
      >
        <svg className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
        {label}
      </Link>
    </div>
  );
}
