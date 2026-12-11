import type { PawnStyle, Team } from '../../shared/types';
import { hexA } from '../lib/theme';

export function Pawn({ team, size = 40, style = 'token', active = false }: { team: Pick<Team, 'color' | 'pawn' | 'name'>; size?: number; style?: PawnStyle; active?: boolean }) {
  const c = team.color;
  if (style === 'emoji') {
    return (
      <div title={team.name} style={{ width: size, height: size, fontSize: size * 0.85, lineHeight: 1, filter: `drop-shadow(0 4px 0 rgba(0,0,0,.4)) drop-shadow(0 0 ${active ? 14 : 0}px ${c})` }} className="flex items-center justify-center">
        {team.pawn}
      </div>
    );
  }
  if (style === 'ring') {
    return (
      <div
        title={team.name}
        className="rounded-full flex items-center justify-center"
        style={{ width: size, height: size, background: '#0b1020', border: `${Math.max(3, size * 0.12)}px solid ${c}`, boxShadow: `0 4px 10px rgba(0,0,0,.5)${active ? `, 0 0 18px ${c}` : ''}`, fontSize: size * 0.5 }}
      >
        {team.pawn}
      </div>
    );
  }
  // "token" 3D: cabeça + base
  return (
    <div title={team.name} className="relative" style={{ width: size, height: size * 1.15 }}>
      <div
        className="absolute left-1/2 -translate-x-1/2 rounded-full"
        style={{ bottom: 0, width: size, height: size * 0.36, background: `radial-gradient(ellipse at 50% 30%, ${hexA(c, 1)}, ${hexA('#000000', 0.6)})`, boxShadow: '0 4px 6px rgba(0,0,0,.6)' }}
      />
      <div
        className="absolute left-1/2 -translate-x-1/2 rounded-full flex items-center justify-center"
        style={{
          bottom: size * 0.16, width: size * 0.86, height: size * 0.86,
          background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${c} 28%, ${hexA(c, 0.85)} 60%, ${hexA('#000000', 0.55)} 100%)`,
          boxShadow: `0 3px 0 rgba(0,0,0,.35)${active ? `, 0 0 ${size * 0.5}px ${c}` : ''}`,
          border: '2px solid rgba(255,255,255,.6)',
          fontSize: size * 0.42,
        }}
      >
        <span style={{ filter: 'drop-shadow(0 1px 0 rgba(0,0,0,.4))' }}>{team.pawn}</span>
      </div>
    </div>
  );
}
