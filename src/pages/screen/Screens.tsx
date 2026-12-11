import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { PublicState, Team } from '../../../shared/types';
import { rankTeams } from '../../../shared/ranking';
import { useI18n } from '../../lib/i18n';
import { Pawn } from '../../components/Pawn';
import { Brand, Logo, QR, fireConfetti } from '../../components/ui';
import { play } from '../../lib/sfx';

export function OpeningScreen({ s }: { s: PublicState }) {
  const th = s.project.theme;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-8">
      {th.logo && <motion.div initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}><Logo src={th.logo} style={{ maxHeight: 160, maxWidth: 600 }} /></motion.div>}
      <motion.div initial={{ scale: 0.3, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }}
        className="tr-display tr-glow-text leading-[0.9]" style={{ fontSize: 190, color: 'var(--c-primary)' }}>
        {th.openingTitle}
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="tr-display text-6xl" style={{ color: 'var(--c-secondary)' }}>
        {th.openingSubtitle}
      </motion.div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="text-4xl opacity-80 mt-4">
        {s.project.client && <b>{s.project.client}</b>} {s.project.name && <>· {s.project.name}</>}
        {(s.project.date || s.project.location) && <div className="text-3xl mt-2 opacity-70">{[s.project.date, s.project.location].filter(Boolean).join(' · ')}</div>}
      </motion.div>
      {th.logo2 && <Logo src={th.logo2} className="absolute bottom-10 right-12" style={{ maxHeight: 90 }} />}
      <div className="absolute bottom-10 left-12 scale-90 origin-bottom-left"><Brand size="sm" /></div>
    </div>
  );
}

export function QrScreen({ s, joinUrl }: { s: PublicState; joinUrl: string }) {
  const { t } = useI18n();
  const shown = joinUrl.replace(/^https?:\/\//, '');
  return (
    <div className="absolute inset-0 flex items-center justify-center gap-24 px-24">
      <motion.div initial={{ scale: 0.6, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} className="p-6 rounded-[40px] bg-white" style={{ boxShadow: '0 0 90px color-mix(in srgb, var(--c-primary) 70%, transparent)' }}>
        <QR text={joinUrl} size={560} />
      </motion.div>
      <div className="flex flex-col gap-8 max-w-[900px]">
        <div className="tr-display text-8xl leading-none tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t('scanToJoin')}</div>
        <div className="text-4xl opacity-80">{t('orGoTo')} <b className="text-white">{shown}</b></div>
        <div className="flex items-center gap-6">
          <div className="tr-card px-10 py-6">
            <div className="text-2xl uppercase tracking-widest opacity-70">{t('code')}</div>
            <div className="tr-display text-8xl tracking-[0.2em]" style={{ color: 'var(--c-accent)' }}>{s.code}</div>
          </div>
          <div className="tr-card px-10 py-6">
            <motion.div key={s.participantCount} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className="tr-display text-8xl">{s.participantCount}</motion.div>
            <div className="text-2xl uppercase tracking-widest opacity-70">{t('participants')}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 max-h-[260px] overflow-hidden">
          {s.participantsLite.slice(-24).map((p) => (
            <motion.span key={p.id} initial={{ scale: 0 }} animate={{ scale: 1 }} className="px-4 py-2 rounded-full text-2xl bg-white/10">
              {p.isCaptain ? '👑 ' : ''}{p.name}
            </motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TeamsScreen({ s }: { s: PublicState }) {
  const { t } = useI18n();
  const cols = s.teams.length > 8 ? 5 : s.teams.length > 4 ? 4 : Math.max(2, s.teams.length);
  return (
    <div className="absolute inset-0 p-16 flex flex-col gap-10">
      <div className="tr-display text-7xl text-center tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t('teams')}</div>
      <div className="grid gap-6 flex-1 content-center" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {s.teams.map((tm, i) => {
          const members = s.participantsLite.filter((p) => p.teamId === tm.id);
          const names = members.length ? members.map((p) => (p.isCaptain ? `👑 ${p.name}` : p.name)) : tm.memberNames;
          return (
            <motion.div key={tm.id} className="tr-card p-6 flex flex-col items-center gap-3 text-center" initial={{ y: 80, opacity: 0, rotate: i % 2 ? 4 : -4 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: i * 0.08, type: 'spring' }}
              style={{ borderTop: `8px solid ${tm.color}` }}>
              <Pawn team={tm} size={90} style={s.project.theme.pawnStyle} />
              <div className="tr-display text-3xl leading-tight" style={{ color: tm.color }}>{tm.name}</div>
              <div className="text-xl opacity-75 leading-snug">{names.slice(0, 6).join(' · ')}{names.length > 6 ? ` +${names.length - 6}` : ''}</div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export function RulesScreen({ s }: { s: PublicState }) {
  const { t, l, lang } = useI18n();
  const r = s.project.rules;
  const pt = lang === 'pt';
  const items = [
    ['🎲', pt ? 'Na sua vez, o capitão lança o dado no telemóvel.' : 'On your turn, the captain rolls the dice on their phone.'],
    ['🟦', pt ? 'A cor da casa onde o peão para define o desafio.' : 'The colour of the landing square sets the challenge.'],
    ['✅', r.moveRule === 'always' ? (pt ? 'Cumprir o desafio dá pontos — o peão fica sempre onde chegou.' : 'Completing the challenge scores points — the pawn always stays.') : (pt ? 'Desafio cumprido: as casas ficam conquistadas. Falhado: regressa à casa anterior.' : 'Challenge completed: you keep the squares. Failed: back to where you were.')],
    ['⭐', pt ? 'Casas surpresa lançam rondas coletivas para todas as equipas.' : 'Surprise squares trigger group rounds for every team.'],
    ['🏁', r.endCondition === 'first_finish' ? (pt ? `Ganha quem chegar primeiro à meta (máx. ${s.project.durationMin} min).` : `First team to the finish wins (max ${s.project.durationMin} min).`) : r.endCondition === 'all_finish' ? (pt ? 'O jogo continua até todas as equipas chegarem à meta.' : 'The game goes on until every team finishes.') : (pt ? `Ao fim de ${s.project.durationMin} minutos ganha a melhor classificação.` : `After ${s.project.durationMin} minutes the best ranking wins.`)],
  ];
  return (
    <div className="absolute inset-0 p-16 flex gap-14">
      <div className="flex-1 flex flex-col gap-6">
        <div className="tr-display text-7xl tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t('rulesTitle')}</div>
        {items.map(([ic, txt], i) => (
          <motion.div key={i} className="tr-card px-8 py-5 flex items-center gap-6 text-[34px]" initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15 * i }}>
            <span className="text-6xl">{ic}</span>{txt}
          </motion.div>
        ))}
      </div>
      <div className="w-[620px] flex flex-col gap-3 justify-center">
        {s.project.categories.filter((c) => c.active).map((c, i) => (
          <motion.div key={c.key} className="rounded-2xl px-6 py-3 flex items-center gap-4 text-3xl font-bold" style={{ background: c.color, boxShadow: 'inset 0 -5px 0 rgba(0,0,0,.25)' }}
            initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.3 + 0.08 * i }}>
            <span className="text-5xl">{c.icon}</span>
            <div className="flex flex-col leading-tight">
              <span>{l(c.name)}</span>
              <span className="text-xl font-medium opacity-85">{l(c.description)}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/** Animação de sorteio — baralha os cartões e revela a ordem */
export function DrawScreen({ s }: { s: PublicState }) {
  const { t } = useI18n();
  const final = useMemo(() => s.order.map((id) => s.teams.find((x) => x.id === id)).filter(Boolean) as Team[], [s.order, s.teams]);
  const [shuffled, setShuffled] = useState<Team[]>(s.teams);
  const [phase, setPhase] = useState<'shuffle' | 'reveal'>('shuffle');
  useEffect(() => {
    setPhase('shuffle');
    let k = 0;
    const id = setInterval(() => {
      k++;
      setShuffled((arr) => [...arr].sort(() => Math.random() - 0.5));
      if (k > 16) {
        clearInterval(id);
        setPhase('reveal');
        play('fanfare');
      }
    }, 180);
    return () => clearInterval(id);
  }, [s.drawSeed]);
  const list = phase === 'shuffle' ? shuffled : final;
  const cols = list.length > 6 ? 2 : 1;
  return (
    <div className="absolute inset-0 p-16 flex flex-col gap-8">
      <div className="tr-display text-7xl text-center tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t('drawTitle')}</div>
      <div className="grid gap-4 flex-1 content-center max-w-[1600px] mx-auto w-full" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridAutoFlow: 'column', gridTemplateRows: `repeat(${Math.ceil(list.length / cols)}, auto)` }}>
        {list.map((tm, i) => (
          <motion.div key={tm.id} layout transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="tr-card px-6 py-4 flex items-center gap-5 text-4xl" style={{ borderLeft: `10px solid ${tm.color}` }}>
            <motion.span key={phase + i} initial={phase === 'reveal' ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ delay: i * 0.12 }}
              className="tr-display w-20 text-center" style={{ color: phase === 'reveal' ? 'var(--c-accent)' : 'rgba(255,255,255,.3)' }}>
              {phase === 'reveal' ? `${i + 1}.º` : '?'}
            </motion.span>
            <Pawn team={tm} size={56} style={s.project.theme.pawnStyle} />
            <span className="tr-display truncate">{tm.name}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export function LeaderboardScreen({ s }: { s: PublicState }) {
  const { t } = useI18n();
  const { ranked, ranks } = rankTeams(s.teams, s.project.rules);
  const last = s.board.length - 1;
  return (
    <div className="absolute inset-0 p-14 flex flex-col gap-6">
      <div className="tr-display text-7xl text-center tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t('leaderboard')}</div>
      <div className="flex-1 flex flex-col gap-3 max-w-[1500px] w-full mx-auto justify-center">
        {ranked.map((tm, i) => (
          <motion.div key={tm.id} layout initial={{ x: -100, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.06 }}
            className="tr-card px-6 py-3 flex items-center gap-6 text-4xl" style={{ borderLeft: `10px solid ${tm.color}` }}>
            <span className="tr-display w-20 text-center" style={{ color: i < 3 ? 'var(--c-accent)' : undefined }}>{ranks[i]}.º</span>
            <Pawn team={tm} size={52} style={s.project.theme.pawnStyle} />
            <span className="tr-display flex-1 truncate">{tm.name}</span>
            <div className="w-[420px] h-5 rounded-full bg-white/10 overflow-hidden">
              <motion.div className="h-full rounded-full" style={{ background: tm.color }} initial={{ width: 0 }} animate={{ width: `${(tm.position / last) * 100}%` }} transition={{ delay: 0.3 + i * 0.06, duration: 0.8 }} />
            </div>
            <span className="w-36 text-right tabular-nums opacity-80">{tm.finishedAt ? '🏁' : `${t('cell')} ${tm.position}`}</span>
            <span className="tr-display w-40 text-right tabular-nums" style={{ color: 'var(--c-accent)' }}>{tm.points}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export function PodiumScreen({ s }: { s: PublicState }) {
  const { t } = useI18n();
  const { ranked } = rankTeams(s.teams, s.project.rules);
  const th = s.project.theme;
  useEffect(() => {
    if (!th.confetti) return;
    const colors = [th.primary, th.secondary, th.accent, '#ffffff'];
    const a = setTimeout(() => fireConfetti(colors, true), 2600);
    const b = setInterval(() => fireConfetti(colors), 5000);
    return () => {
      clearTimeout(a);
      clearInterval(b);
    };
  }, [th]);
  const podium = [ranked[1], ranked[0], ranked[2]];
  const heights = [300, 420, 220];
  const delays = [1.2, 2.2, 0.4];
  const labels = [t('second'), t('first'), t('third')];
  return (
    <div className="absolute inset-0 flex flex-col items-center p-14">
      <motion.div className="tr-display text-8xl tr-glow-text" style={{ color: 'var(--c-accent)' }} initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        🏆 {th.podiumTitle}
      </motion.div>
      {s.tie && <div className="tr-display text-4xl mt-2" style={{ color: 'var(--c-secondary)' }}>{t('tie')}</div>}
      <div className="flex-1 flex items-end gap-10 pb-10">
        {podium.map((tm, i) =>
          tm ? (
            <div key={tm.id} className="flex flex-col items-center gap-4 w-[380px]">
              <motion.div initial={{ y: -300, opacity: 0, scale: 0.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: delays[i] + 0.5, type: 'spring', stiffness: 140, damping: 12 }} className="flex flex-col items-center gap-3">
                <Pawn team={tm} size={i === 1 ? 140 : 110} style={th.pawnStyle} active={i === 1} />
                <div className="tr-display text-4xl text-center leading-tight" style={{ color: tm.color }}>{tm.name}</div>
                <div className="text-3xl opacity-80">{tm.points} {t('pts')}</div>
              </motion.div>
              <motion.div className="w-full rounded-t-3xl flex items-start justify-center pt-6 tr-display text-8xl"
                style={{ background: `linear-gradient(180deg, ${tm.color}, color-mix(in srgb, ${tm.color} 40%, #000))`, boxShadow: `0 0 60px ${tm.color}`, color: 'rgba(255,255,255,.9)' }}
                initial={{ height: 0 }} animate={{ height: heights[i] }} transition={{ delay: delays[i], duration: 0.8, ease: [0.2, 1.3, 0.4, 1] }}>
                {labels[i]}
              </motion.div>
            </div>
          ) : (
            <div key={i} className="w-[380px]" />
          ),
        )}
      </div>
      {ranked.length > 3 && (
        <motion.div className="flex gap-4 flex-wrap justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.4 }}>
          {ranked.slice(3).map((tm, i) => (
            <span key={tm.id} className="px-5 py-2 rounded-full bg-white/10 text-2xl">{i + 4}.º {tm.pawn} {tm.name} · {tm.points}</span>
          ))}
        </motion.div>
      )}
    </div>
  );
}
