// Album art, or a colored tile with initials when Last.fm has none. The color
// comes from the name, so the same album always gets the same tile.
const TILES = [
  'from-pink-500/70 to-violet-500/70',
  'from-violet-500/70 to-indigo-500/70',
  'from-rose-500/70 to-pink-500/70',
  'from-fuchsia-500/70 to-violet-600/70',
  'from-indigo-500/70 to-pink-500/70',
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const initials = (s: string) =>
  s.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '♪';

export default function ArtTile({ image, name, className = '' }: { image: string | null; name: string; className?: string }) {
  if (image) {
    return <img src={image} alt="" loading="lazy" decoding="async" className={`object-cover bg-bd-primary/40 ${className}`} />;
  }
  return (
    <span aria-hidden="true" className={`flex items-center justify-center bg-gradient-to-br ${TILES[hash(name) % TILES.length]} font-bold text-white/90 ${className}`}>
      <span className="text-[0.7em] tracking-wide">{initials(name)}</span>
    </span>
  );
}
