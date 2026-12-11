import { useEffect, useRef, useState } from 'react';
import type { MediaState } from '../../shared/types';
import { serverNow } from '../lib/socket';

interface Cue {
  start: number;
  end: number;
  text: string;
}
function parseTime(t: string) {
  const p = t.trim().replace(',', '.').split(':').map(Number);
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
}
export function parseVtt(src: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = src.replace(/\r/g, '').split(/\n\n+/);
  for (const b of blocks) {
    const lines = b.split('\n');
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, z] = lines[i].split('-->');
    cues.push({ start: parseTime(a), end: parseTime(z.trim().split(' ')[0]), text: lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '') });
  }
  return cues;
}

const mediaPos = (m: MediaState) => (m.playing ? m.position + (serverNow() - m.updatedAt) / 1000 : m.position);

/** Leitor sincronizado com o estado do servidor (o animador controla) */
export function SyncedMedia({ media, audible, onTime, className, style }: { media: MediaState; audible: boolean; onTime?: (t: number) => void; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLMediaElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.volume = media.volume;
    el.muted = media.muted || !audible;
    const target = mediaPos(media);
    if (Math.abs(el.currentTime - target) > 0.7) {
      try {
        el.currentTime = target;
      } catch {
        /* ainda sem metadados */
      }
    }
    if (media.playing) el.play().catch(() => undefined);
    else el.pause();
  }, [media, audible]);
  useEffect(() => {
    const id = setInterval(() => {
      const el = ref.current;
      if (!el) return;
      if (media.end > 0 && el.currentTime >= media.end && !el.paused) el.pause();
      onTime?.(el.currentTime);
    }, 150);
    return () => clearInterval(id);
  }, [media.end, onTime]);
  if (!media.url) return null;
  return media.kind === 'video' ? (
    <video ref={(e) => { ref.current = e; }} src={media.url} className={className} style={style} playsInline preload="auto" />
  ) : (
    <audio ref={(e) => { ref.current = e; }} src={media.url} preload="auto" />
  );
}

/** Letras: ficheiro VTT/SRT sincronizado ou texto com avanço manual */
export function Lyrics({ subtitles, lyrics, time, manualLine, big = true }: { subtitles?: string; lyrics?: string; time: number; manualLine: number; big?: boolean }) {
  const [cues, setCues] = useState<Cue[]>([]);
  useEffect(() => {
    if (!subtitles) return setCues([]);
    fetch(subtitles).then((r) => r.text()).then((t) => setCues(parseVtt(t))).catch(() => setCues([]));
  }, [subtitles]);
  let lines: string[] = [];
  let idx = -1;
  if (cues.length) {
    lines = cues.map((c) => c.text);
    idx = cues.findIndex((c) => time >= c.start && time < c.end);
    if (idx < 0) {
      const nextI = cues.findIndex((c) => c.start > time);
      idx = nextI > 0 ? nextI - 1 : -1;
    }
  } else if (lyrics) {
    lines = lyrics.split('\n').filter((x) => x.trim());
    idx = manualLine;
  }
  if (!lines.length) return null;
  const fs = big ? 64 : 22;
  return (
    <div className="text-center flex flex-col items-center gap-3">
      {idx > 0 && <div style={{ fontSize: fs * 0.55 }} className="opacity-40">{lines[idx - 1]}</div>}
      <div
        className="tr-display"
        style={{ fontSize: fs, color: idx >= 0 ? 'var(--c-accent)' : 'var(--c-text)', textShadow: '0 0 24px color-mix(in srgb, var(--c-accent) 60%, transparent), 0 4px 0 rgba(0,0,0,.4)' }}
      >
        {idx >= 0 ? lines[idx] : '♪ ♪ ♪'}
      </div>
      {idx + 1 < lines.length && <div style={{ fontSize: fs * 0.6 }} className="opacity-70">{lines[idx + 1]}</div>}
    </div>
  );
}
