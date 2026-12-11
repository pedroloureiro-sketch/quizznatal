import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import type { Particles as ParticlesKind } from '../../shared/types';
import { serverNow, useNow } from '../lib/socket';

/* ---------------------------------------------------------------- Palco 16:9 */
export function Stage({ children, width = 1920, height = 1080 }: { children: ReactNode; width?: number; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(el.clientWidth / width, el.clientHeight / height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);
  return (
    <div ref={ref} className="w-full h-full overflow-hidden flex items-center justify-center bg-black">
      <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'center', flex: 'none' }} className="relative overflow-hidden">
        {children}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Dado 3D */
const FACE_ROT: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(0deg) rotateY(-90deg)',
  3: 'rotateX(-90deg) rotateY(0deg)',
  4: 'rotateX(90deg) rotateY(0deg)',
  5: 'rotateX(0deg) rotateY(90deg)',
  6: 'rotateX(0deg) rotateY(180deg)',
};
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Face({ n, size, tf }: { n: number; size: number; tf: string }) {
  return (
    <div
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 p-[14%]"
      style={{
        transform: `${tf} translateZ(${size / 2}px)`,
        borderRadius: size * 0.18,
        background: 'radial-gradient(circle at 30% 25%, #ffffff, #e9e6ff 55%, #c8c2f0)',
        boxShadow: 'inset 0 0 0 3px rgba(0,0,0,.08), inset 0 -8px 16px rgba(0,0,0,.12)',
        backfaceVisibility: 'hidden',
      }}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className="flex items-center justify-center">
          {PIPS[n].includes(i) && (
            <div className="rounded-full" style={{ width: size * 0.17, height: size * 0.17, background: n === 1 ? 'var(--c-secondary, #e11d48)' : '#1e1b4b', boxShadow: 'inset 0 3px 4px rgba(0,0,0,.5)' }} />
          )}
        </div>
      ))}
    </div>
  );
}
export function Dice({ value, rolling, size = 160 }: { value: number | null; rolling: boolean; size?: number }) {
  const [spin, setSpin] = useState(0);
  useEffect(() => {
    if (!rolling) return;
    const id = setInterval(() => setSpin((s) => s + 1), 90);
    return () => clearInterval(id);
  }, [rolling]);
  const tf = rolling
    ? `rotateX(${spin * 97}deg) rotateY(${spin * 131}deg) rotateZ(${spin * 41}deg)`
    : `${FACE_ROT[value ?? 1]} rotateX(-18deg) rotateY(22deg)`;
  const faces: Array<[number, string]> = [
    [1, 'rotateY(0deg)'], [6, 'rotateY(180deg)'], [2, 'rotateY(90deg)'], [5, 'rotateY(-90deg)'], [3, 'rotateX(90deg)'], [4, 'rotateX(-90deg)'],
  ];
  return (
    <div style={{ width: size, height: size, perspective: size * 5 }}>
      <motion.div
        className="relative w-full h-full"
        style={{ transformStyle: 'preserve-3d', transform: tf, transition: rolling ? 'transform 90ms linear' : 'transform 700ms cubic-bezier(.2,1.4,.4,1)' }}
        animate={rolling ? { y: [0, -size * 0.35, 0] } : { y: 0 }}
        transition={rolling ? { repeat: Infinity, duration: 0.45 } : {}}
      >
        {faces.map(([n, r]) => (
          <Face key={n} n={n} size={size} tf={r} />
        ))}
      </motion.div>
    </div>
  );
}

/* ---------------------------------------------------------------- Cronómetro */
export function useRemaining(deadline: number | null | undefined, paused: boolean, pausedAt: number | null | undefined) {
  const now = useNow(100);
  if (!deadline) return 0;
  const ref = paused && pausedAt ? pausedAt : now;
  return Math.max(0, deadline - ref);
}

export function TimerRing({ deadline, total, paused, pausedAt, size = 200, onTick }: { deadline: number; total: number; paused: boolean; pausedAt?: number | null; size?: number; onTick?: (s: number) => void }) {
  const rem = useRemaining(deadline, paused, pausedAt);
  const sec = Math.ceil(rem / 1000);
  const frac = total > 0 ? Math.min(1, rem / (total * 1000)) : 0;
  const lastSec = useRef(sec);
  useEffect(() => {
    if (sec !== lastSec.current) {
      lastSec.current = sec;
      if (sec <= 5 && sec > 0) onTick?.(sec);
    }
  }, [sec, onTick]);
  const r = size / 2 - size * 0.07;
  const C = 2 * Math.PI * r;
  const color = sec <= 5 ? 'var(--c-danger)' : sec <= 10 ? 'var(--c-accent)' : 'var(--c-primary)';
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.12)" strokeWidth={size * 0.08} fill="rgba(0,0,0,.35)" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={size * 0.08} fill="none" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: 'stroke-dashoffset .1s linear, stroke .3s', filter: `drop-shadow(0 0 ${size * 0.05}px ${color})` }}
        />
      </svg>
      <motion.div
        key={sec <= 5 ? sec : 'n'}
        initial={sec <= 5 ? { scale: 1.5 } : false}
        animate={{ scale: 1 }}
        className="absolute inset-0 flex items-center justify-center tr-display"
        style={{ fontSize: size * 0.36, color }}
      >
        {paused ? '⏸' : sec}
      </motion.div>
    </div>
  );
}

export function TimerBar({ deadline, total, paused, pausedAt }: { deadline: number; total: number; paused: boolean; pausedAt?: number | null }) {
  const rem = useRemaining(deadline, paused, pausedAt);
  const frac = total > 0 ? Math.min(1, rem / (total * 1000)) : 0;
  const sec = Math.ceil(rem / 1000);
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-3 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${frac * 100}%`, background: sec <= 5 ? 'var(--c-danger)' : 'var(--c-primary)', transition: 'width .1s linear' }} />
      </div>
      <span className="tr-display text-xl w-12 text-right tabular-nums">{paused ? '⏸' : sec}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- QR Code */
export function QR({ text, size = 300, dark = '#0b0620', light = '#ffffff' }: { text: string; size?: number; dark?: string; light?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!text) return;
    QRCode.toDataURL(text, { width: size * 2, margin: 1, color: { dark, light }, errorCorrectionLevel: 'M' }).then(setSrc).catch(() => setSrc(''));
  }, [text, size, dark, light]);
  return src ? <img src={src} width={size} height={size} alt="QR" style={{ imageRendering: 'pixelated', borderRadius: 16 }} /> : <div style={{ width: size, height: size }} />;
}

/* ---------------------------------------------------------------- Confettis */
export function fireConfetti(colors?: string[], big = false) {
  const opts = { colors, disableForReducedMotion: true };
  confetti({ ...opts, particleCount: big ? 220 : 120, spread: 100, startVelocity: 55, origin: { y: 0.65 } });
  if (big) {
    setTimeout(() => confetti({ ...opts, particleCount: 120, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } }), 250);
    setTimeout(() => confetti({ ...opts, particleCount: 120, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } }), 400);
  }
}

/* ---------------------------------------------------------------- Partículas de fundo */
export function Particles({ kind, count = 40 }: { kind: ParticlesKind; count?: number }) {
  const items = useRef(
    Array.from({ length: count }, () => ({ x: Math.random() * 100, d: 6 + Math.random() * 10, delay: -Math.random() * 16, s: 0.5 + Math.random(), drift: (Math.random() - 0.5) * 120 })),
  ).current;
  if (kind === 'none') return null;
  if (kind === 'grid')
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="tr-grid-floor" />
        {items.slice(0, 25).map((p, i) => (
          <div key={i} className="absolute rounded-full bg-white" style={{ left: `${p.x}%`, top: `${(i * 37) % 45}%`, width: 3 * p.s, height: 3 * p.s, animation: `tr-twinkle ${2 + p.s * 2}s ${p.delay}s infinite` }} />
        ))}
      </div>
    );
  if (kind === 'stars')
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {items.map((p, i) => (
          <div key={i} className="absolute rounded-full" style={{ left: `${p.x}%`, top: `${(i * 53) % 100}%`, width: 4 * p.s, height: 4 * p.s, background: i % 3 ? '#fff' : 'var(--c-accent)', animation: `tr-twinkle ${2 + p.s * 3}s ${p.delay}s infinite` }} />
        ))}
      </div>
    );
  const glyph = kind === 'snow' ? '❄' : '♪';
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {items.map((p, i) => (
        <div
          key={i}
          className="absolute -top-8"
          style={{
            left: `${p.x}%`, fontSize: 14 + p.s * 18, opacity: 0.25 + p.s * 0.35, color: kind === 'notes' ? (i % 2 ? 'var(--c-primary)' : 'var(--c-secondary)') : '#fff',
            animation: `tr-fall ${p.d}s ${p.delay}s linear infinite`, ['--drift' as string]: `${p.drift}px`,
          }}
        >
          {glyph}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Diversos */
export function Logo({ src, className = '', style }: { src?: string; className?: string; style?: React.CSSProperties }) {
  if (!src) return null;
  return <img src={src} alt="" className={`object-contain ${className}`} style={style} />;
}

export function Brand({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const fs = size === 'lg' ? 'text-6xl' : size === 'md' ? 'text-3xl' : 'text-xl';
  return (
    <div className="leading-none">
      <div className={`tr-display ${fs} tr-glow-text`} style={{ color: 'var(--c-primary)' }}>
        TEAM <span style={{ color: 'var(--c-secondary)' }}>RACE</span>
      </div>
      <div className="text-[0.7em] tracking-[0.3em] uppercase opacity-70 mt-1" style={{ fontSize: size === 'lg' ? 18 : 11 }}>
        by Experience Sport
      </div>
    </div>
  );
}

export const serverNowFn = serverNow;

export function Modal({ open, onClose, children, title, wide }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto" onMouseDown={onClose}>
      <div className={`bo-card w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} my-8`} onMouseDown={(e) => e.stopPropagation()}>
        {title && (
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
            <h3 className="font-bold text-lg">{title}</h3>
            <button className="opacity-60 hover:opacity-100 text-xl" onClick={onClose} aria-label="Fechar">
              ×
            </button>
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Toast({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] bg-black/85 text-white px-4 py-2 rounded-xl text-sm shadow-xl border border-white/10">{msg}</div>;
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const tRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (m: string) => {
    setMsg(m);
    clearTimeout(tRef.current);
    tRef.current = setTimeout(() => setMsg(null), 2600);
  };
  return { msg, show, node: <Toast msg={msg} /> };
}
