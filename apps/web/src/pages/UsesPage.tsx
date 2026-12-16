import PageShell from '../components/layout/PageShell';
import { useGamingStats } from '../lib/gaming';

// What I use. Items marked `todo` are placeholders: shown with a dashed
// outline on the dev server so they're easy to spot and fill in, and left
// out of production builds entirely, so a placeholder can never ship.
// `steamHours` adds live playtime on that platform from /api/gaming (the same
// numbers as the Gaming card's "Where I play").

type Item = { name: string; note?: string; href?: string; todo?: boolean; steamHours?: 'Windows' | 'Steam Deck' };
type Group = { title: string; items: Item[] };

const GROUPS: Group[] = [
  {
    title: 'Desk',
    items: [
      { name: 'MacBook Air 13-inch (M4, 2025)', note: '10-core M4, 16 GB of memory, 512 GB of storage. Everything on this site was built on it.' },
      { name: 'ASUS ROG Azoth', note: 'White 75% wireless keyboard with ROG NX Snow linear switches and PBT keycaps. The board behind my Monkeytype scores.', href: 'https://rog.asus.com/us/keyboards/keyboards/compact/rog-azoth-model/' },
      { name: 'Logitech G502 Lightspeed', note: 'Wireless gaming mouse, in white', href: 'https://www.logitechg.com/en-us/shop/p/g502-lightspeed-wireless-gaming-mouse.910-005565' },
      { name: 'ASUS TUF Gaming VG27BQ', note: '27-inch 1440p monitor at 165 Hz', href: 'https://www.asus.com/us/displays-desktops/monitors/tuf-gaming/tuf-gaming-vg27bq/' },
    ],
  },
  {
    title: 'Gaming',
    items: [
      { name: 'Gaming PC', note: 'Built it myself in 2022: Core i5-12600K, RTX 3070 Ti, 32 GB of DDR4, 7 TB of storage, all in white. Parts below', steamHours: 'Windows' },
      { name: 'Steam Deck OLED', note: '1 TB model', href: 'https://www.steamdeck.com/en/oled', steamHours: 'Steam Deck' },
      { name: 'PlayStation 5', note: 'Trophies are on my PSNProfiles, linked from the Gaming card', href: 'https://www.playstation.com/en-us/ps5/' },
      { name: 'LG B2 55-inch OLED', note: '4K OLED TV the PlayStation plays on', href: 'https://www.lg.com/us/tvs/lg-oled55b2pua-oled-4k-tv' },
    ],
  },
  {
    title: 'Gaming PC parts',
    items: [
      { name: 'Intel Core i5-12600K', note: 'Processor: 10 cores (6 performance, 4 efficiency), up to 4.9 GHz', href: 'https://www.amazon.com/dp/B09FX4D72T' },
      { name: 'ZOTAC RTX 3070 Ti Trinity OC', note: 'Graphics: GeForce RTX 3070 Ti, 8 GB of GDDR6X', href: 'https://www.amazon.com/dp/B09CML48LD' },
      { name: 'ASUS Prime Z690-P WiFi D4', note: 'Motherboard: ATX, DDR4, Wi-Fi 6', href: 'https://www.amazon.com/dp/B09J1RGF19' },
      { name: 'Corsair Vengeance RGB Pro SL', note: 'Memory: 32 GB (2 × 16 GB) of DDR4-3600, in white', href: 'https://www.amazon.com/dp/B08SQRF8MJ' },
      { name: 'Corsair iCUE H150i Elite Capellix', note: 'Cooling: 360 mm liquid CPU cooler, in white', href: 'https://www.amazon.com/dp/B08Q86DSTX' },
      { name: 'Samsung 970 EVO Plus 2 TB', note: 'Storage: NVMe M.2 SSD', href: 'https://www.amazon.com/dp/B07MFZXR1B' },
      { name: 'Samsung 970 EVO Plus 1 TB', note: 'Storage: NVMe M.2 SSD', href: 'https://www.amazon.com/dp/B07MFZY2F2' },
      { name: 'Seagate BarraCuda 4 TB', note: 'Storage: 3.5-inch hard drive', href: 'https://www.amazon.com/dp/B07D9C7SQH' },
      { name: 'Corsair RM1000x', note: 'Power: 1000 W, 80 Plus Gold, fully modular', href: 'https://www.amazon.com/dp/B08R5PH1VY' },
      { name: 'Lian Li Lancool II Mesh C RGB', note: 'Case: mid-tower, in Snow White', href: 'https://www.amazon.com/dp/B09MLX3W5Z' },
    ],
  },
  {
    title: 'Audio and video',
    items: [
      { name: 'Sennheiser HD 600', note: 'Headphones', href: 'https://us.sennheiser-hearing.com/products/hd-600' },
      { name: 'FX-Audio DAC-X6', note: 'DAC and headphone amp that drives the HD 600s', href: 'https://www.amazon.com/dp/B07TW2JQNN' },
      { name: 'Blue Yeti', note: 'USB microphone, in Midnight Blue', href: 'https://www.logitechg.com/en-us/shop/p/yeti-premium-usb-microphone.988-000101' },
      { name: 'Logitech Brio 101', note: '1080p webcam for meetings and video calls', href: 'https://www.amazon.com/dp/B0BXGFFSL1' },
    ],
  },
  {
    title: 'Writing code',
    items: [
      { name: 'VS Code', note: 'Main editor, with the Dracula theme', href: 'https://code.visualstudio.com' },
      { name: 'Android Studio', note: 'Android builds and emulators for Sprout' },
      { name: 'iTerm2', note: 'Terminal', href: 'https://iterm2.com' },
      { name: 'Claude Code', note: 'For architecture questions, debugging hard problems and building features faster', href: 'https://claude.com/claude-code' },
      { name: 'GitHub Copilot', note: 'Completions and refactors in the editor', href: 'https://github.com/features/copilot' },
      { name: 'Xcode', note: 'iOS and macOS builds for Sprout' },
      { name: 'Firefox and Chrome', note: 'Firefox day to day; Chrome for building ClearPath' },
    ],
  },
  {
    title: 'Shipping',
    items: [
      { name: 'Cloudflare Workers, Pages and D1', note: 'Hosting for this site, Sprout, ClearPath and Redacted Records', href: 'https://www.cloudflare.com/developer-platform/' },
      { name: 'GitHub Actions', note: 'Every push to main deploys; CI on every pull request' },
      { name: 'pnpm', note: 'Workspaces for this monorepo', href: 'https://pnpm.io' },
      { name: 'Playwright and Vitest', note: 'Browser checks and unit tests' },
      { name: 'Flutter', note: 'One codebase for Sprout on iPad, iPhone, Android and macOS', href: 'https://flutter.dev' },
    ],
  },
];

const showTodos = import.meta.env.DEV;

export default function UsesPage() {
  const platforms = useGamingStats()?.steam.platforms ?? [];
  const hoursOn = (label: string) => platforms.find((p) => p.label === label)?.hours;
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => showTodos || !i.todo) })).filter((g) => g.items.length);
  return (
    <PageShell title="Uses">
      <section className="max-w-3xl mx-auto px-6 py-14">
        <p className="text-xs font-mono text-tx-accent/80 mb-2">Uses</p>
        <h1 className="text-4xl font-bold text-tx-primary mb-3">What I use</h1>
        <p className="text-lg text-tx-secondary mb-12">The hardware, software and services behind my work.</p>
        <div className="space-y-10">
          {groups.map((g) => (
            <div key={g.title}>
              <h2 className="text-sm font-semibold text-tx-muted uppercase tracking-wider mb-3">{g.title}</h2>
              <ul className="glass rounded-2xl divide-y divide-bd-primary/60">
                {g.items.map((i) => (
                  <li
                    key={i.name}
                    className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-4 ${i.todo ? 'outline-2 outline-dashed outline-amber-400/70 -outline-offset-4 rounded-xl' : ''}`}
                  >
                    <span className="sm:w-56 shrink-0 font-medium text-tx-primary">
                      {i.href ? (
                        <a href={i.href} target="_blank" rel="noopener noreferrer" className="hover:text-tx-accent transition-colors">{i.name} ↗</a>
                      ) : i.name}
                    </span>
                    <span className={`text-sm ${i.todo ? 'text-amber-400' : 'text-tx-secondary'}`}>
                      {i.note}
                      {i.steamHours && hoursOn(i.steamHours) != null && (
                        <span className="text-tx-secondary">
                          {i.note ? '. ' : ''}
                          <span className="font-mono text-tx-primary">{hoursOn(i.steamHours)!.toLocaleString('en-US')} h</span> on Steam so far
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
