import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { BoardStyle, Category, Cell, PawnStyle, Team } from '../../shared/types';
import { serpentineLayout } from '../../shared/board';
import { useI18n } from '../lib/i18n';
import { hexA } from '../lib/theme';
import { Pawn } from './Pawn';

const STEP_MS = 480;

interface Props {
  board: Cell[];
  categories: Category[];
  teams: Team[];
  width: number;
  height: number;
  activeTeamId?: string | null;
  boardStyle?: BoardStyle;
  pawnStyle?: PawnStyle;
  onStep?: () => void;
  onCellClick?: (i: number) => void;
  selectedCell?: number | null;
  showLabels?: boolean;
  animate?: boolean;
}

/** Posições exibidas avançam casa a casa até à posição real (animação de deslocação) */
function useSteppedPositions(teams: Team[], animate: boolean, onStep?: () => void) {
  const [disp, setDisp] = useState<Record<string, number>>(() => Object.fromEntries(teams.map((t) => [t.id, t.position])));
  const target = useMemo(() => Object.fromEntries(teams.map((t) => [t.id, t.position])), [teams]);
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  useEffect(() => {
    if (!animate) {
      setDisp(target);
      return;
    }
    const id = setInterval(() => {
      setDisp((d) => {
        let changed = false;
        const next: Record<string, number> = { ...d };
        for (const [tid, pos] of Object.entries(target)) {
          const cur = d[tid] ?? pos;
          if (cur !== pos) {
            next[tid] = cur + Math.sign(pos - cur);
            changed = true;
          } else next[tid] = pos;
        }
        if (changed) stepRef.current?.();
        return changed ? next : d;
      });
    }, STEP_MS);
    return () => clearInterval(id);
  }, [target, animate]);
  return disp;
}

export function Board({
  board, categories, teams, width, height, activeTeamId, boardStyle = '3d', pawnStyle = 'token', onStep, onCellClick, selectedCell, showLabels = true, animate = true,
}: Props) {
  const { t, l } = useI18n();
  const n = board.length;
  const layout = useMemo(() => serpentineLayout(n), [n]);
  const cols = Math.max(...layout.map((p) => p.col)) + 1;
  const rows = Math.max(...layout.map((p) => p.row)) + 1;
  const slotW = width / cols;
  const slotH = height / rows;
  const cw = Math.min(slotW * 0.8, slotH * 1.15);
  const ch = Math.min(slotH * 0.74, cw * 0.95);
  const disp = useSteppedPositions(teams, animate, onStep);
  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.key, c])), [categories]);
  const pts = layout.map((p) => [p.x * width, p.y * height] as const);

  // agrupar peões por casa
  const byCell = new Map<number, Team[]>();
  for (const tm of teams) {
    const pos = Math.max(0, Math.min(n - 1, disp[tm.id] ?? tm.position));
    if (!byCell.has(pos)) byCell.set(pos, []);
    byCell.get(pos)!.push(tm);
  }
  const pawnSize = Math.max(18, Math.min(cw * 0.3, 64));

  return (
    <div className="relative" style={{ width, height }}>
      {/* percurso */}
      <svg className="absolute inset-0 pointer-events-none" width={width} height={height}>
        <defs>
          <filter id="pathglow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--c-primary)" strokeOpacity={0.5} strokeWidth={ch * 0.22} strokeLinecap="round" strokeLinejoin="round" filter="url(#pathglow)" />
        <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--c-surface)" strokeWidth={ch * 0.16} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--c-primary)" strokeOpacity={0.75} strokeWidth={3} strokeDasharray="10 14" strokeLinecap="round" strokeLinejoin="round">
          <animate attributeName="stroke-dashoffset" from="48" to="0" dur="1.6s" repeatCount="indefinite" />
        </polyline>
      </svg>

      {board.map((cell, i) => {
        const [x, y] = pts[i];
        const cat = cell.categoryKey ? catMap[cell.categoryKey] : null;
        const special = cell.special;
        const color =
          special === 'start' ? '#64748b' : special === 'finish' ? '#f8fafc' : special === 'surprise' ? '#f5b301' : special === 'bonus' ? '#06b6d4' : cat?.color ?? '#475569';
        const icon = special === 'start' ? '🚦' : special === 'finish' ? '🏁' : special === 'surprise' ? '⭐' : special === 'bonus' ? '💎' : special === 'collective' ? '👥' : cat?.icon ?? '❔';
        const label = special === 'start' ? t('start') : special === 'finish' ? t('finish') : special === 'surprise' ? t('surprise') : special === 'bonus' ? t('bonus') : special === 'collective' ? t('collective') : cat ? l(cat.name) : '';
        const occupied = byCell.has(i);
        const active = !!activeTeamId && byCell.get(i)?.some((tm) => tm.id === activeTeamId);
        const tile =
          boardStyle === 'neon'
            ? { background: hexA('#000000', 0.45), border: `3px solid ${color}`, boxShadow: `0 0 18px ${hexA(color, 0.7)}, inset 0 0 14px ${hexA(color, 0.35)}` }
            : boardStyle === 'flat'
              ? { background: color, border: '2px solid rgba(255,255,255,.15)' }
              : {
                background: `linear-gradient(160deg, ${hexA(color, 1)} 0%, ${hexA(color, 0.78)} 100%)`,
                boxShadow: `0 ${ch * 0.09}px 0 ${hexA('#000000', 0.45)}, 0 ${ch * 0.12}px ${ch * 0.25}px ${hexA('#000000', 0.5)}, inset 0 3px 0 rgba(255,255,255,.35)`,
                border: '2px solid rgba(255,255,255,.25)',
              };
        const finishBg =
          special === 'finish' && boardStyle !== 'neon'
            ? { backgroundImage: 'repeating-conic-gradient(#111 0 25%, #f8fafc 0 50%)', backgroundSize: `${ch / 4}px ${ch / 4}px` }
            : {};
        const dark = boardStyle === 'neon' || special === 'finish';
        return (
          <motion.div
            key={i}
            onClick={onCellClick ? () => onCellClick(i) : undefined}
            className={`absolute rounded-[18%] flex flex-col items-center justify-center select-none ${onCellClick ? 'cursor-pointer hover:brightness-110' : ''}`}
            style={{
              left: x - cw / 2, top: y - ch / 2, width: cw, height: ch, ...tile, ...finishBg,
              outline: selectedCell === i ? '4px solid var(--c-accent)' : undefined, outlineOffset: 4,
            }}
            animate={active ? { scale: [1, 1.07, 1] } : { scale: 1 }}
            transition={active ? { repeat: Infinity, duration: 1.4 } : { duration: 0.3 }}
          >
            {special === 'surprise' && (
              <div className="absolute inset-0 rounded-[18%] overflow-hidden pointer-events-none">
                <div className="absolute inset-0" style={{ background: 'linear-gradient(110deg, transparent 30%, rgba(255,255,255,.55) 50%, transparent 70%)', backgroundSize: '200% 100%', animation: 'tr-shimmer 2.4s linear infinite' }} />
              </div>
            )}
            <span
              className="absolute font-black tr-display"
              style={{ top: ch * 0.05, left: cw * 0.08, fontSize: Math.max(10, ch * 0.16), color: dark && special !== 'finish' ? color : '#fff', textShadow: '0 2px 0 rgba(0,0,0,.4)' }}
            >
              {special === 'finish' ? '' : i}
            </span>
            <span style={{ fontSize: ch * (occupied ? 0.3 : 0.38), filter: 'drop-shadow(0 3px 0 rgba(0,0,0,.35))', lineHeight: 1 }}>{special === 'finish' ? '' : icon}</span>
            {showLabels && cw > 90 && (
              <span
                className="tr-display text-center leading-none px-1 truncate max-w-full"
                style={{
                  fontSize: Math.max(9, ch * 0.105), marginTop: ch * 0.04, color: special === 'finish' ? '#111' : dark ? color : '#fff',
                  textShadow: special === 'finish' ? '0 0 6px #fff, 0 0 3px #fff' : '0 2px 0 rgba(0,0,0,.35)',
                  background: special === 'finish' ? 'rgba(255,255,255,.85)' : undefined, borderRadius: 6, paddingInline: 6,
                }}
              >
                {label}
              </span>
            )}
          </motion.div>
        );
      })}

      {/* peões */}
      {[...byCell.entries()].flatMap(([cellIdx, list]) =>
        list.map((tm, k) => {
          const [x, y] = pts[cellIdx];
          const perRow = Math.min(5, list.length);
          const row = Math.floor(k / 5);
          const col = k % 5;
          const rowCount = Math.min(5, list.length - row * 5);
          const spread = Math.min(pawnSize * 0.75, cw / (perRow + 0.5));
          const px = x + (col - (rowCount - 1) / 2) * spread;
          const py = y + ch * 0.18 - row * pawnSize * 0.55;
          const isActive = tm.id === activeTeamId;
          return (
            <motion.div
              key={tm.id}
              className="absolute"
              style={{ zIndex: isActive ? 30 : 10 + k, marginLeft: -pawnSize / 2, marginTop: -pawnSize }}
              initial={false}
              animate={{ left: px, top: py, scale: isActive ? 1.25 : 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            >
              <motion.div animate={{ y: [0, -pawnSize * 0.35, 0] }} transition={{ duration: 0.35 }} key={disp[tm.id]}>
                <Pawn team={tm} size={pawnSize} style={pawnStyle} active={isActive} />
              </motion.div>
            </motion.div>
          );
        }),
      )}
    </div>
  );
}
