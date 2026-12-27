import { useRef, useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playJump, playDeath, playMilestone, playNazgul } from '../lib/gameAudio';
import type { LeaderboardEntry } from '@portfolio/shared';

// The Road to Mordor (Easter Egg G): an endless runner on a canvas. Gandalf
// jumps orc pikes, and from 100 leagues fell beasts swoop in low. Everything
// is drawn with canvas paths (no emoji, no image files): parallax ranges,
// Mount Doom and Barad-dûr, lava seams and embers. Start, game over and the
// Hall of Fame are HTML over the canvas, in the site's own type.
//
// The simulation steps at a fixed 60 per second whatever the display's
// refresh rate (it used to step once per frame, so 120 Hz screens ran it at
// double speed), and the canvas is drawn at the screen's pixel density.

// ─── Canvas / physics constants (logical pixels) ───────────────────────────────
const W       = 900;
const H       = 340;
const GROUND  = 252;   // y of the ground surface
const PLYR_X  = 120;   // player horizontal position (fixed)
const P_SIZE  = 40;    // player sprite size the hitbox is measured from
const GRAVITY = 0.62;
const JUMP_V  = -14.5;
const STEP_MS = 1000 / 60;

// Hitbox fractions, applied to sprite size. Player is centered at PLYR_X,
// bottom at playerBottom; obstacle centered at obs.x, bottom at obs.y.
const P_HW = 0.28;
const P_HH = 0.82;
const O_HW = 0.27;
const O_HH = 0.78;

const MILESTONES = [100, 500, 1000, 2500];

const API_URL = import.meta.env.VITE_API_URL as string;

// Palette: Mordor at night, with the site's warm accent for text
const C = {
  skyTop: '#0a0509', skyMid: '#260c0b', skyLow: '#55190c',
  far: '#200b0c', mid: '#140607', groundTop: '#24110b', groundLow: '#0b0504', rim: '#4b2314',
  lava: '#ff5a14', ember: '#ffb347', gold: '#f2c46d',
};

type Phase = 'idle' | 'running' | 'dead';
type Kind  = 'pikes' | 'nazgul';

interface Obstacle { x: number; y: number; size: number; kind: Kind; seed: number }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; kind: 'ember' | 'dust' }

interface GS {
  phase: Phase;
  score: number; hiScore: number;
  speed: number; frame: number; clock: number; // clock: steps since mount, runs in every phase
  playerBottom: number; vy: number; onGround: boolean;
  obstacles: Obstacle[];
  particles: Particle[];
  nextIn: number;
  dist: number; // ground scrolled, for the parallax layers
  lastMilestone: number;
  banner: { text: string; t: number } | null;
  shake: number; flash: number;
  paused: boolean;
}

// ─── Leaderboard UI state ─────────────────────────────────────────────────────
type DeadUI =
  | { phase: 'hidden' }
  | { phase: 'loading' }
  | { phase: 'hof';        entries: LeaderboardEntry[] }
  | { phase: 'name_input'; entries: LeaderboardEntry[]; score: number }
  | { phase: 'board';      entries: LeaderboardEntry[]; newId?: string; score: number };

function fresh(hiScore = 0, keep?: GS): GS {
  return {
    phase: 'idle',
    score: 0, hiScore,
    speed: 5.5, frame: 0, clock: keep?.clock ?? 0,
    playerBottom: GROUND, vy: 0, onGround: true,
    obstacles: [],
    particles: keep?.particles.filter((p) => p.kind === 'ember') ?? [],
    nextIn: 90,
    dist: keep?.dist ?? 0,
    lastMilestone: 0,
    banner: null,
    shake: 0, flash: 0,
    paused: false,
  };
}

const pad = (n: number) => String(n).padStart(5, '0');

// Small seeded random, so the scenery is the same every time
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// A jagged ridge across one tile (W wide), as y values every `step` px
function ridge(seed: number, step: number, base: number, amp: number) {
  const r = rng(seed);
  const pts: number[] = [];
  let y = base;
  for (let x = 0; x <= W; x += step) {
    y = Math.max(base - amp, Math.min(base + amp * 0.3, y + (r() - 0.52) * amp * 0.55));
    pts.push(y);
  }
  pts[pts.length - 1] = pts[0]; // tiles seamlessly
  return pts;
}

// Lava seams in the ground: short glowing polylines across one tile
function seams(seed: number) {
  const r = rng(seed);
  return Array.from({ length: 9 }, () => {
    const x0 = r() * W;
    const y0 = GROUND + 12 + r() * (H - GROUND - 24);
    const pts: [number, number][] = [[x0, y0]];
    for (let i = 0; i < 4; i++) {
      const [px, py] = pts[pts.length - 1];
      pts.push([px + 12 + r() * 26, Math.max(GROUND + 8, Math.min(H - 6, py + (r() - 0.5) * 14))]);
    }
    return pts;
  });
}

const FAR = ridge(7, 30, 178, 46);
const MID = ridge(19, 22, 226, 26);
const SEAMS = seams(31);

// ─── Line icons (Lucide, ISC), in the current text color ──────────────────────
const GLYPHS = {
  trophy: '<path d="M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978"/><path d="M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978"/><path d="M18 9h1.5a1 1 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6 9H4.5a1 1 0 0 1 0-5H6"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  replay: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
};
function Glyph({ name, size = 16, className = '' }: { name: keyof typeof GLYPHS; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" className={className} dangerouslySetInnerHTML={{ __html: GLYPHS[name] }} />
  );
}

const Kbd = ({ children }: { children: string }) => (
  <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300 shadow-[inset_0_-1px_0_rgba(255,255,255,0.08)]">
    {children}
  </kbd>
);

const btnPrimary = 'inline-flex items-center gap-2 rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';
const btnGhost = 'inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300';

// Panels over the canvas (outside the component, so typing doesn't remount them)
function Panel({ children, wide = false, light = false }: { children: React.ReactNode; wide?: boolean; light?: boolean }) {
  return (
    <div className={`absolute inset-0 flex items-center justify-center p-4 ${light ? 'bg-gradient-to-r from-transparent via-[#07040a]/60 to-transparent' : 'bg-[#07040a]/70 backdrop-blur-[2px]'}`}>
      <div data-ui className={`w-full ${wide ? 'max-w-xl' : 'max-w-sm'} max-h-full overflow-auto flex flex-col items-center text-center`}>
        {children}
      </div>
    </div>
  );
}

const Eyebrow = ({ children, tone = 'text-amber-300/70' }: { children: string; tone?: string }) => (
  <p className={`text-[11px] font-semibold uppercase tracking-[0.22em] ${tone}`}>{children}</p>
);

// ─── Drawing ──────────────────────────────────────────────────────────────────
function drawRidge(ctx: CanvasRenderingContext2D, pts: number[], step: number, offset: number, color: string) {
  const o = offset % W;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, GROUND + 1);
  for (let tile = 0; tile < 2; tile++) {
    for (let i = 0; i < pts.length; i++) ctx.lineTo(tile * W + i * step - o, pts[i]);
  }
  ctx.lineTo(W, GROUND + 1);
  ctx.closePath();
  ctx.fill();
}

function drawScenery(ctx: CanvasRenderingContext2D, g: GS, reduced: boolean) {
  const t = g.clock;

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, C.skyTop);
  sky.addColorStop(0.6, C.skyMid);
  sky.addColorStop(1, C.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND);

  // Glow over the horizon, strongest under Mount Doom
  const haze = ctx.createRadialGradient(770, GROUND, 0, 770, GROUND, 520);
  haze.addColorStop(0, 'rgba(255,90,20,0.22)');
  haze.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, GROUND);

  // Barad-dûr: a dark spire with the Eye at the top
  ctx.fillStyle = '#0c0406';
  ctx.beginPath();
  ctx.moveTo(586, GROUND);
  ctx.lineTo(594, 92);
  ctx.lineTo(590, 80);
  ctx.lineTo(597, 86);
  ctx.lineTo(600, 70);
  ctx.lineTo(603, 86);
  ctx.lineTo(610, 80);
  ctx.lineTo(606, 92);
  ctx.lineTo(614, GROUND);
  ctx.fill();
  const pulse = reduced ? 0.8 : 0.7 + Math.sin(t * 0.05) * 0.3;
  const eye = ctx.createRadialGradient(600, 78, 0, 600, 78, 22);
  eye.addColorStop(0, `rgba(255,170,60,${0.9 * pulse})`);
  eye.addColorStop(0.35, `rgba(255,80,10,${0.45 * pulse})`);
  eye.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(600, 78, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd08a';
  ctx.beginPath();
  ctx.ellipse(600, 78, 4.5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#120404';
  ctx.fillRect(599.4, 76, 1.2, 4);

  // Mount Doom, with smoke rising off the crater
  ctx.fillStyle = '#1e0a0a';
  ctx.beginPath();
  ctx.moveTo(650, GROUND);
  ctx.lineTo(748, 112);
  ctx.quadraticCurveTo(770, 104, 792, 112);
  ctx.lineTo(890, GROUND);
  ctx.fill();
  // lava running down the near face
  ctx.strokeStyle = 'rgba(255,90,20,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(772, 110);
  ctx.quadraticCurveTo(778, 150, 768, 182);
  ctx.quadraticCurveTo(760, 210, 772, GROUND);
  ctx.stroke();
  const crater = ctx.createRadialGradient(770, 108, 0, 770, 108, 60);
  crater.addColorStop(0, `rgba(255,120,30,${0.6 * pulse})`);
  crater.addColorStop(1, 'rgba(255,90,0,0)');
  ctx.fillStyle = crater;
  ctx.beginPath();
  ctx.arc(770, 108, 60, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const life = ((t * 0.25 + i * 40) % 280) / 280; // 0 → 1 as a puff rises
    const x = 770 - life * 150 + Math.sin(i * 2.1 + life * 3) * 10;
    const y = 104 - life * 92;
    const r = 10 + life * 30;
    const puff = ctx.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, `rgba(70,34,30,${0.4 * (1 - life)})`);
    puff.addColorStop(1, 'rgba(70,34,30,0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Parallax ranges
  drawRidge(ctx, FAR, 30, g.dist * 0.12, C.far);
  drawRidge(ctx, MID, 22, g.dist * 0.4, C.mid);

  // Ground, with glowing seams that scroll at full speed
  const ground = ctx.createLinearGradient(0, GROUND, 0, H);
  ground.addColorStop(0, C.groundTop);
  ground.addColorStop(1, C.groundLow);
  ctx.fillStyle = ground;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = C.rim;
  ctx.fillRect(0, GROUND, W, 2);

  const o = g.dist % W;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, color] of [[5, 'rgba(255,90,20,0.12)'], [1.6, 'rgba(255,120,40,0.7)']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let tile = 0; tile < 2; tile++) {
      for (const seam of SEAMS) {
        ctx.beginPath();
        seam.forEach(([x, y], i) => (i ? ctx.lineTo(x + tile * W - o, y) : ctx.moveTo(x + tile * W - o, y)));
        ctx.stroke();
      }
    }
  }
}

// Gandalf: grey cloak and pointed hat, staff with a light at the tip
function drawWizard(ctx: CanvasRenderingContext2D, x: number, b: number, g: GS) {
  const running = g.phase === 'running' && g.onGround;
  const stride = running ? Math.sin(g.frame * 0.42) : 0;
  const airborne = !g.onGround;
  const flutter = running ? Math.sin(g.frame * 0.42 + 1) * 1.5 : airborne ? -2 : 0;

  // Legs
  ctx.strokeStyle = '#2e2a2a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (airborne) {
    ctx.moveTo(x - 3, b - 10); ctx.lineTo(x - 6, b - 5);
    ctx.moveTo(x + 3, b - 10); ctx.lineTo(x + 5, b - 4);
  } else {
    ctx.moveTo(x - 2, b - 10); ctx.lineTo(x - 2 + stride * 6, b - 1);
    ctx.moveTo(x + 2, b - 10); ctx.lineTo(x + 2 - stride * 6, b - 1);
  }
  ctx.stroke();

  // Cloak
  const cloak = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
  cloak.addColorStop(0, '#5d6168');
  cloak.addColorStop(0.55, '#9a9fa7');
  cloak.addColorStop(1, '#c2a58f'); // warm rim from the lava light
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(x - 6, b - 30);
  ctx.quadraticCurveTo(x, b - 33, x + 6, b - 30);
  ctx.lineTo(x + 10, b - 9);
  ctx.quadraticCurveTo(x + 2, b - 6 + flutter, x - 12 - flutter, b - 8);
  ctx.closePath();
  ctx.fill();

  // Beard
  ctx.fillStyle = '#d9d6d0';
  ctx.beginPath();
  ctx.moveTo(x - 1, b - 31);
  ctx.lineTo(x + 6, b - 31);
  ctx.quadraticCurveTo(x + 5, b - 24, x + 2, b - 20);
  ctx.closePath();
  ctx.fill();

  // Hat: wide brim, tall crooked crown
  ctx.fillStyle = '#6f747c';
  ctx.beginPath();
  ctx.ellipse(x, b - 31.5, 11.5, 2.6, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#80858d';
  ctx.beginPath();
  ctx.moveTo(x - 6, b - 32);
  ctx.quadraticCurveTo(x - 4, b - 41, x - 10 - flutter * 0.5, b - 47);
  ctx.quadraticCurveTo(x + 1, b - 42, x + 6, b - 32);
  ctx.closePath();
  ctx.fill();

  // Staff and its light
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + 9, b - 3);
  ctx.lineTo(x + 13, b - 44);
  ctx.stroke();
  const lightR = 11 + Math.sin(g.clock * 0.1) * 1.5;
  const light = ctx.createRadialGradient(x + 13, b - 46, 0, x + 13, b - 46, lightR);
  light.addColorStop(0, 'rgba(255,255,255,0.95)');
  light.addColorStop(0.3, 'rgba(200,225,255,0.45)');
  light.addColorStop(1, 'rgba(160,200,255,0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(x + 13, b - 46, lightR, 0, Math.PI * 2);
  ctx.fill();
}

// Orc pikes: a few iron spikes with heated tips (1 to 3, by obstacle)
function drawPikes(ctx: CanvasRenderingContext2D, o: Obstacle) {
  const s = o.size;
  const count = 1 + Math.floor(o.seed * 3);
  const r = rng(Math.floor(o.seed * 1e6));
  // Embers glowing at the foot, so the pikes stand out from the dark ground
  const foot = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, s * 0.7);
  foot.addColorStop(0, 'rgba(255,100,30,0.35)');
  foot.addColorStop(1, 'rgba(255,100,30,0)');
  ctx.fillStyle = foot;
  ctx.fillRect(o.x - s * 0.7, o.y - s * 0.7, s * 1.4, s * 0.75);
  for (let i = 0; i < count; i++) {
    const cx = o.x + (count === 1 ? 0 : (i / (count - 1) - 0.5) * s * 0.36);
    const h = s * (0.62 + r() * 0.18);
    const half = s * 0.09;
    const lean = (r() - 0.5) * 4;
    const grad = ctx.createLinearGradient(0, o.y, 0, o.y - h);
    grad.addColorStop(0, '#3a2a26');
    grad.addColorStop(0.7, '#6e5a52');
    grad.addColorStop(0.86, '#ff8a3a');
    grad.addColorStop(1, '#ffd08a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - half, o.y);
    ctx.lineTo(cx + lean, o.y - h);
    ctx.lineTo(cx + half, o.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,140,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // a lashed crossbar holding them together
  if (count > 1) {
    ctx.strokeStyle = '#7a5a40';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(o.x - s * 0.24, o.y - s * 0.22);
    ctx.lineTo(o.x + s * 0.24, o.y - s * 0.28);
    ctx.stroke();
  }
}

// A fell beast flying left, wings beating
function drawFellBeast(ctx: CanvasRenderingContext2D, o: Obstacle, clock: number) {
  const s = o.size;
  const cx = o.x;
  const cy = o.y - s * 0.42;
  const flap = Math.sin(clock * 0.28 + o.seed * 6);
  ctx.fillStyle = '#0b0406';
  // wings
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.1, cy);
    ctx.quadraticCurveTo(cx + dir * s * 0.1, cy - s * (0.5 + flap * 0.35), cx + s * 0.55, cy - s * (0.3 + flap * 0.5) * dir * -1 - s * 0.05);
    ctx.quadraticCurveTo(cx + s * 0.3, cy - s * 0.02, cx + s * 0.12, cy + s * 0.04);
    ctx.closePath();
    ctx.fill();
  }
  // body, neck, head, tail
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.3, s * 0.13, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b0406';
  ctx.lineWidth = s * 0.08;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.2, cy - s * 0.02);
  ctx.quadraticCurveTo(cx - s * 0.4, cy - s * 0.18, cx - s * 0.5, cy - s * 0.08);
  ctx.moveTo(cx + s * 0.25, cy);
  ctx.quadraticCurveTo(cx + s * 0.5, cy + s * 0.08, cx + s * 0.62, cy - s * 0.02);
  ctx.stroke();
  // rider
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.06, cy - s * 0.1);
  ctx.quadraticCurveTo(cx, cy - s * 0.38, cx + s * 0.08, cy - s * 0.1);
  ctx.fill();
  // rim light and eye
  ctx.strokeStyle = 'rgba(255,120,60,0.6)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.3, s * 0.13, -0.08, Math.PI * 0.9, Math.PI * 1.6);
  ctx.stroke();
  ctx.fillStyle = '#ff4a1a';
  ctx.beginPath();
  ctx.arc(cx - s * 0.5, cy - s * 0.09, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx: CanvasRenderingContext2D, g: GS) {
  for (const p of g.particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'ember') {
      ctx.fillStyle = `rgba(255,${150 + Math.floor(a * 60)},70,${a * 0.9})`;
      ctx.fillRect(p.x, p.y, p.r, p.r);
    } else {
      ctx.fillStyle = `rgba(120,80,60,${a * 0.5})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHud(ctx: CanvasRenderingContext2D, g: GS) {
  if (g.phase === 'idle') return;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242,196,109,0.55)';
  ctx.fillText('LEAGUES', 18, 14);
  ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = C.gold;
  ctx.fillText(pad(g.score), 18, 27);
  if (g.hiScore > 0) {
    ctx.textAlign = 'right';
    ctx.font = '600 10px Inter, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(242,196,109,0.4)';
    ctx.fillText('BEST', W - 18, 14);
    ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(242,196,109,0.65)';
    ctx.fillText(pad(g.hiScore), W - 18, 28);
  }
  if (g.banner) {
    const a = Math.min(1, g.banner.t / 20);
    ctx.textAlign = 'center';
    ctx.font = '600 13px Inter, system-ui, sans-serif';
    ctx.fillStyle = `rgba(242,196,109,${a})`;
    ctx.fillText(g.banner.text, W / 2, 26 - (1 - a) * 6);
  }
}

function draw(ctx: CanvasRenderingContext2D, g: GS, reduced: boolean) {
  ctx.save();
  if (g.shake > 0 && !reduced) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawScenery(ctx, g, reduced);
  for (const o of g.obstacles) (o.kind === 'pikes' ? drawPikes(ctx, o) : drawFellBeast(ctx, o, g.clock));
  drawWizard(ctx, PLYR_X, g.playerBottom, g);
  drawParticles(ctx, g);
  ctx.restore();
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,60,20,${g.flash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
  // Soft vignette, so the edges fall into shadow
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  drawHud(ctx, g);
}

function dust(g: GS, n: number) {
  for (let i = 0; i < n; i++) {
    g.particles.push({ x: PLYR_X - 4 + Math.random() * 8, y: GROUND - 2, vx: -1 - Math.random() * 2, vy: -Math.random() * 1.2, life: 22, max: 22, r: 2 + Math.random() * 2, kind: 'dust' });
  }
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function RingRunner({ onClose }: { onClose: () => void }) {
  const canvasRef      = useRef<HTMLCanvasElement>(null);
  const gsRef          = useRef<GS>(fresh());
  const closeBtnRef    = useRef<HTMLButtonElement>(null);
  const stageRef       = useRef<HTMLDivElement>(null);
  const onDeathRef     = useRef<((score: number) => void) | undefined>(undefined);
  const isNameInputRef = useRef(false);
  const isHofRef       = useRef(false);
  // Signed start-of-run ticket; the API checks the score against its age
  const ticketRef      = useRef('');

  const [phase,      setPhase]      = useState<Phase>('idle');
  const [deadUI,     setDeadUI]     = useState<DeadUI>({ phase: 'hidden' });
  const [nameVal,    setNameVal]    = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [best,       setBest]       = useState(0);
  const [paused,     setPaused]     = useState(false);
  const deadUIRef = useRef(deadUI);
  deadUIRef.current = deadUI;

  // ── Shared leaderboard fetch ─────────────────────────────────────────────────
  const fetchBoard = useCallback(async (): Promise<LeaderboardEntry[]> => {
    const res  = await fetch(`${API_URL}/api/leaderboard`);
    const data = (await res.json()) as { entries: LeaderboardEntry[] };
    return data.entries;
  }, []);

  // ── Hall of Fame (from the start screen) ─────────────────────────────────────
  const openHof = useCallback(async () => {
    if (gsRef.current.phase === 'running') return;
    isHofRef.current = true;
    setDeadUI({ phase: 'loading' });
    try {
      setDeadUI({ phase: 'hof', entries: await fetchBoard() });
    } catch {
      setDeadUI({ phase: 'hof', entries: [] });
    }
  }, [fetchBoard]);

  const closeHof = useCallback(() => {
    isHofRef.current = false;
    setDeadUI({ phase: 'hidden' });
  }, []);

  // ── On-death handler ────────────────────────────────────────────────────────
  const handleDeath = useCallback(async (score: number) => {
    setPhase('dead');
    setBest(gsRef.current.hiScore);
    setDeadUI({ phase: 'loading' });
    try {
      const entries = await fetchBoard();
      const qualifies = score > 0 && (entries.length < 10 || score > (entries[entries.length - 1]?.score ?? 0));
      if (qualifies) {
        isNameInputRef.current = true;
        setDeadUI({ phase: 'name_input', entries, score });
      } else {
        setDeadUI({ phase: 'board', entries, score });
      }
    } catch {
      setDeadUI({ phase: 'board', entries: [], score });
    }
  }, [fetchBoard]);

  // Keep ref pointing to latest handler (avoids stale closure in game loop)
  useEffect(() => {
    onDeathRef.current = handleDeath;
  }, [handleDeath]);

  // ── Name submit ─────────────────────────────────────────────────────────────
  const submitName = useCallback(async () => {
    if (deadUI.phase !== 'name_input') return;
    const name = nameVal.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
    if (name.length !== 3) return;

    setSubmitting(true);
    try {
      const res  = await fetch(`${API_URL}/api/leaderboard`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name, score: deadUI.score, ticket: ticketRef.current }),
      });
      const data = (await res.json()) as { entry: LeaderboardEntry | null; entries: LeaderboardEntry[] };
      isNameInputRef.current = false;
      setDeadUI({ phase: 'board', entries: data.entries ?? deadUI.entries, newId: data.entry?.id, score: deadUI.score });
    } catch {
      isNameInputRef.current = false;
      setDeadUI({ phase: 'board', entries: deadUI.entries, score: deadUI.score });
    } finally {
      setSubmitting(false);
    }
  }, [deadUI, nameVal]);

  const skipName = useCallback(() => {
    if (deadUI.phase !== 'name_input') return;
    isNameInputRef.current = false;
    setDeadUI({ phase: 'board', entries: deadUI.entries, score: deadUI.score });
  }, [deadUI]);

  // ── Run ticket ─────────────────────────────────────────────────────────────
  const fetchTicket = useCallback(() => {
    ticketRef.current = '';
    fetch(`${API_URL}/api/leaderboard/start`)
      .then((r) => r.json() as Promise<{ ticket: string }>)
      .then(({ ticket }) => { ticketRef.current = ticket; })
      .catch(() => { /* offline: the score just won't be accepted */ });
  }, []);

  // ── start / restart / jump ─────────────────────────────────────────────────
  const start = useCallback(() => {
    const g = gsRef.current;
    if (g.phase === 'dead') Object.assign(g, fresh(g.hiScore, g));
    g.phase = 'running';
    isHofRef.current = false;
    isNameInputRef.current = false;
    fetchTicket();
    setPhase('running');
    setPaused(false);
    setDeadUI({ phase: 'hidden' });
    setNameVal('');
  }, [fetchTicket]);

  // Pause: P, or leaving the tab or window mid-run. Space, P or Resume continue.
  const setPause = useCallback((on: boolean) => {
    const g = gsRef.current;
    if (g.phase !== 'running' || g.paused === on) return;
    g.paused = on;
    setPaused(on);
  }, []);

  const jump = useCallback(() => {
    if (isNameInputRef.current || isHofRef.current) return;
    const g = gsRef.current;
    if (g.paused) return setPause(false);
    if (g.phase === 'idle') return start();
    if (g.phase === 'dead') {
      // Not while the board is still loading, or a stray tap would skip it
      if (deadUIRef.current.phase === 'board') start();
      return;
    }
    if (g.onGround) {
      g.vy = JUMP_V;
      g.onGround = false;
      dust(g, 5);
      playJump();
    }
  }, [start, setPause]);

  // ── Game loop ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const g = gsRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Sharp on high-density screens
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const step = () => {
      if (g.paused) return; // everything holds still, embers included
      g.clock++;

      // Embers drift up in every phase
      if (g.particles.filter((p) => p.kind === 'ember').length < (reduced ? 12 : 34) && Math.random() < 0.4) {
        g.particles.push({ x: Math.random() * W, y: GROUND + Math.random() * 40, vx: -0.3 - Math.random() * 0.6, vy: -0.4 - Math.random() * 0.8, life: 160, max: 160, r: 1 + Math.random() * 1.6, kind: 'ember' });
      }
      for (const p of g.particles) {
        p.x += p.vx - (p.kind === 'ember' && g.phase === 'running' ? g.speed * 0.15 : 0);
        p.y += p.vy;
        p.vx += p.kind === 'ember' ? Math.sin((g.clock + p.y) * 0.03) * 0.02 : 0;
        p.life--;
      }
      g.particles = g.particles.filter((p) => p.life > 0 && p.x > -10);
      if (g.shake > 0) g.shake = Math.max(0, g.shake - 0.6);
      if (g.flash > 0) g.flash = Math.max(0, g.flash - 0.05);
      if (g.banner && --g.banner.t <= 0) g.banner = null;

      if (g.phase === 'idle') g.dist += 1.2; // the scenery drifts on the start screen
      if (g.phase !== 'running') return;

      g.frame++;
      g.score = Math.floor(g.frame / 6);
      // Gradual linear speed ramp: reaches the cap (13) around 2500 leagues (~4 min)
      g.speed = Math.min(5.5 + g.score * 0.003, 13);
      g.dist += g.speed;

      for (const m of MILESTONES) {
        if (g.score >= m && g.lastMilestone < m) {
          g.lastMilestone = m;
          g.banner = { text: `${m.toLocaleString('en-US')} LEAGUES`, t: 110 };
          playMilestone();
        }
      }

      // Player physics
      const wasAir = !g.onGround;
      g.vy += GRAVITY;
      g.playerBottom = Math.min(g.playerBottom + g.vy, GROUND);
      if (g.playerBottom >= GROUND) {
        g.playerBottom = GROUND;
        g.vy           = 0;
        g.onGround     = true;
        if (wasAir) dust(g, 4);
      }

      // Spawn obstacles
      g.nextIn--;
      if (g.nextIn <= 0) {
        const isAir = g.score > 100 && Math.random() < 0.28;
        const size  = 30 + Math.floor(Math.random() * 14);
        g.obstacles.push({ x: W + size, y: isAir ? GROUND - 54 : GROUND, kind: isAir ? 'nazgul' : 'pikes', size, seed: Math.random() });
        if (isAir) playNazgul();
        const minGap = Math.max(55, 95 - g.score * 0.022);
        g.nextIn = minGap + Math.floor(Math.random() * minGap * 0.9);
      }

      for (const obs of g.obstacles) obs.x -= g.speed * (obs.kind === 'nazgul' ? 1.08 : 1);
      g.obstacles = g.obstacles.filter((o) => o.x > -80);

      // AABB collision
      const pL = PLYR_X - P_SIZE * P_HW;
      const pR = PLYR_X + P_SIZE * P_HW;
      const pT = g.playerBottom - P_SIZE * P_HH;
      const pB = g.playerBottom - 2;
      for (const obs of g.obstacles) {
        const oL = obs.x - obs.size * O_HW;
        const oR = obs.x + obs.size * O_HW;
        const oT = obs.y - obs.size * O_HH;
        const oB = obs.y - 2;
        if (pL < oR && pR > oL && pT < oB && pB > oT) {
          g.phase = 'dead';
          g.shake = 9;
          g.flash = 1;
          if (g.score > g.hiScore) g.hiScore = g.score;
          playDeath();
          onDeathRef.current?.(g.score);
          break;
        }
      }
    };

    let last = performance.now();
    let acc = 0;
    let raf = 0;
    const frame = (now: number) => {
      acc += Math.min(250, now - last); // a background tab doesn't fast-forward
      last = now;
      while (acc >= STEP_MS) {
        step();
        acc -= STEP_MS;
      }
      draw(ctx, g, reduced);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        if (isNameInputRef.current || isHofRef.current) return;
        if ((e.target as HTMLElement | null)?.closest?.('input, textarea')) return;
        e.preventDefault(); // also stops Space pressing whichever button has focus
        (document.activeElement as HTMLElement | null)?.blur?.();
        jump();
      }
      if (e.code === 'KeyP') {
        if (isNameInputRef.current || isHofRef.current) return;
        setPause(!g.paused);
        return;
      }
      if (e.code === 'Escape') {
        if (isHofRef.current) { closeHof(); return; }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    stageRef.current?.focus({ preventScroll: true });
    const onAway = () => setPause(true);
    const onVisibility = () => document.visibilityState === 'hidden' && onAway();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onAway);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onAway);
    };
  }, [jump, onClose, closeHof, setPause]);

  // Tap or click anywhere on the stage to jump, except on the panels' controls
  const onStagePointer = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-ui]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    jump();
  };

  // ── Leaderboard list ───────────────────────────────────────────────────────
  const RANK = ['text-amber-300', 'text-zinc-300', 'text-orange-400/90'];
  const renderEntries = (entries: LeaderboardEntry[], newId?: string) =>
    entries.length === 0 ? (
      <p className="text-sm text-zinc-500 text-center py-6">No names yet. Be the first.</p>
    ) : (
      <ol className="grid sm:grid-flow-col sm:grid-rows-5 sm:grid-cols-2 gap-x-6 gap-y-0.5 w-full">
        {entries.map((e, i) => (
          <li
            key={e.id}
            className={`flex items-center gap-3 rounded-md px-2.5 py-1 font-mono text-sm ${
              e.id === newId ? 'bg-amber-300/10 ring-1 ring-amber-300/40 text-amber-200' : 'text-zinc-300'
            }`}
          >
            <span className={`w-5 text-right tabular-nums ${RANK[i] ?? 'text-zinc-600'}`}>{i + 1}</span>
            <span className="tracking-[0.2em] uppercase">{e.name}</span>
            <span className="ml-auto tabular-nums text-zinc-400">{pad(e.score)}</span>
          </li>
        ))}
      </ol>
    );

  const renderOverlay = () => {
    if (deadUI.phase === 'loading') {
      return (
        <Panel>
          <div className="h-6 w-6 rounded-full border-2 border-amber-300 border-t-transparent motion-safe:animate-spin" aria-hidden="true" />
          <p className="mt-3 text-sm text-zinc-400" role="status">Consulting the palantír…</p>
        </Panel>
      );
    }

    if (deadUI.phase === 'hof') {
      return (
        <Panel wide>
          <Eyebrow>Hall of Fame</Eyebrow>
          <p className="mt-1 mb-4 text-xs text-zinc-500">The ten who went furthest</p>
          {renderEntries(deadUI.entries)}
          <button type="button" onClick={closeHof} className={`${btnGhost} mt-5`}>
            <Glyph name="back" /> Back
          </button>
        </Panel>
      );
    }

    if (deadUI.phase === 'name_input') {
      const canSubmit = nameVal.replace(/[^A-Za-z0-9]/g, '').length === 3 && !submitting;
      return (
        <Panel>
          <Eyebrow>A new record</Eyebrow>
          <p className="mt-2 font-mono text-4xl font-semibold tabular-nums text-amber-200">{pad(deadUI.score)}</p>
          <p className="mt-1 text-xs text-zinc-500">leagues, a place in the Hall of Fame</p>
          <label htmlFor="rr-name" className="mt-5 text-sm text-zinc-300">Leave your mark, three letters</label>
          <input
            id="rr-name"
            autoFocus
            maxLength={3}
            value={nameVal}
            onChange={(e) => setNameVal(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit) void submitName(); }}
            className="mt-2 w-36 rounded-lg border border-white/15 bg-white/5 py-2 pl-[0.6em] text-center font-mono text-3xl uppercase tracking-[0.6em] text-amber-200 outline-none caret-amber-300 focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/20"
            autoComplete="off"
            spellCheck={false}
          />
          <div className="mt-5 flex items-center gap-2">
            <button type="button" onClick={() => void submitName()} disabled={!canSubmit} className={btnPrimary}>
              {submitting ? 'Inscribing…' : 'Inscribe'}
            </button>
            <button type="button" onClick={skipName} className={btnGhost}>Skip</button>
          </div>
        </Panel>
      );
    }

    if (deadUI.phase === 'board') {
      const { entries, newId, score } = deadUI;
      return (
        <Panel wide>
          <Eyebrow tone="text-red-400/80">You shall not pass</Eyebrow>
          <p className="mt-1.5 text-zinc-400 text-sm">
            Fell at <span className="font-mono text-lg font-semibold text-amber-200 tabular-nums">{pad(score)}</span> leagues
            {best > 0 && score < best && <span className="text-zinc-500"> · best {pad(best)}</span>}
          </p>
          <div className="mt-4 w-full rounded-xl border border-white/10 bg-black/30 p-3">
            <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300/60">
              <Glyph name="trophy" size={13} /> Hall of Fame
            </p>
            {renderEntries(entries, newId)}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <button type="button" onClick={start} className={btnPrimary}>
              <Glyph name="replay" /> Run again
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-500">or <Kbd>Space</Kbd></span>
          </div>
        </Panel>
      );
    }

    if (paused && phase === 'running') {
      return (
        <Panel light>
          <Eyebrow>Paused</Eyebrow>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-amber-200">{pad(gsRef.current.score)}</p>
          <p className="mt-1 text-xs text-zinc-500">leagues so far</p>
          <button type="button" onClick={() => setPause(false)} className={`${btnPrimary} mt-5`}>
            <Glyph name="play" size={14} /> Resume
          </button>
          <p className="mt-4 hidden sm:flex items-center gap-1.5 text-xs text-zinc-500">
            or <Kbd>Space</Kbd> <Kbd>P</Kbd>
          </p>
        </Panel>
      );
    }

    if (phase === 'idle') {
      return (
        <Panel light>
          <Eyebrow>An easter egg</Eyebrow>
          <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight bg-gradient-to-b from-amber-100 to-amber-400 bg-clip-text text-transparent">
            The Road to Mordor
          </h2>
          <p className="mt-2 text-sm italic text-zinc-400">“Fly, you fools.”</p>
          <p className="mt-4 text-sm text-zinc-300 leading-relaxed">
            Jump the orc pikes. Past 100 leagues, the fell beasts come in low.
          </p>
          <div className="mt-5 flex items-center gap-3">
            <button type="button" onClick={start} className={btnPrimary}>
              <Glyph name="play" size={14} /> Start
            </button>
            <button type="button" onClick={() => void openHof()} className={btnGhost}>
              <Glyph name="trophy" /> Hall of Fame
            </button>
          </div>
          <p className="mt-4 hidden sm:flex items-center gap-1.5 text-xs text-zinc-500">
            Jump <Kbd>Space</Kbd> <Kbd>↑</Kbd> · pause <Kbd>P</Kbd> · leave <Kbd>Esc</Kbd>
          </p>
          <p className="mt-4 sm:hidden text-xs text-zinc-500">Tap anywhere to jump</p>
        </Panel>
      );
    }
    return null;
  };

  const overlay = renderOverlay();
  const overlayKey = deadUI.phase !== 'hidden' ? deadUI.phase : paused ? 'paused' : phase;

  return (
    <motion.div
      className="fixed inset-0 z-[9995]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="The Road to Mordor, a runner game"
    >
      <div className="absolute inset-0 bg-[#07040a] sm:bg-black/80 sm:backdrop-blur-sm" />

      <div className="relative z-10 flex items-center justify-center w-full h-full pointer-events-none sm:p-6">
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 12 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          className="ring-runner-card pointer-events-auto w-full sm:max-w-5xl p-3 sm:p-4 flex flex-col"
        >
          <div className="flex items-center justify-between mb-3 px-1 shrink-0">
            <p className="flex items-center gap-2.5 text-sm font-semibold tracking-wide text-zinc-100">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-orange-500 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-500" />
              </span>
              The Road to Mordor
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void openHof()}
                disabled={phase === 'running'}
                title="Hall of Fame"
                aria-label="Hall of Fame"
                className="rounded-lg p-2 text-zinc-400 hover:text-amber-300 hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default"
              >
                <Glyph name="trophy" size={17} />
              </button>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close the game"
                className="rounded-lg p-2 -mr-1 text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <Glyph name="x" size={18} />
              </button>
            </div>
          </div>

          {/* Stage. On phones it's a square, the wide canvas centred in it; the
              bars above and below continue the sky and the ground. */}
          <div
            ref={stageRef}
            tabIndex={-1}
            onPointerDown={onStagePointer}
            className="relative rounded-xl overflow-hidden aspect-square sm:aspect-auto flex items-center sm:block ring-1 ring-white/10 select-none outline-none"
            style={{ touchAction: 'none', background: `linear-gradient(to bottom, ${C.skyTop} 0%, ${C.skyTop} 50%, ${C.groundLow} 50%)` }}
          >
            <canvas ref={canvasRef} className="w-full block shrink-0" style={{ aspectRatio: `${W} / ${H}` }} aria-hidden="true" />
            <AnimatePresence>
              {overlay && (
                <motion.div
                  key={overlayKey}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="absolute inset-0"
                >
                  {overlay}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {/* Portrait phones get a much bigger stage sideways */}
          <p className="rr-portrait-tip mt-3 text-center text-xs text-zinc-500">
            Turn your phone sideways for a bigger view.
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}
