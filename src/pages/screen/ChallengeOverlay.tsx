import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { PublicState, Team } from '../../../shared/types';
import { useI18n } from '../../lib/i18n';
import { Pawn } from '../../components/Pawn';
import { TimerRing, useRemaining } from '../../components/ui';
import { Lyrics, SyncedMedia } from '../../components/Media';
import { hexA } from '../../lib/theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const OPT_COLORS = ['#3b82f6', '#ef4444', '#eab308', '#22c55e', '#a855f7', '#f97316'];

export function ChallengeOverlay({ state, audible, onTick }: { state: PublicState; audible: boolean; onTick: (s: number) => void }) {
  const { t, l, mode, surprise } = useI18n();
  const run = state.challenge!;
  const ch = run.data;
  const cat = state.project.categories.find((c) => c.key === ch.categoryKey);
  const color = cat?.color ?? '#8b5cf6';
  const teams = run.teamIds.map((id) => state.teams.find((x) => x.id === id)).filter(Boolean) as Team[];
  const owner = state.teams.find((x) => x.id === run.ownerTeamId);
  const [mediaTime, setMediaTime] = useState(0);
  const introRem = useRemaining(run.introEndsAt, state.paused, state.pausedAt);
  const revealed = run.phase === 'reveal';
  const hasLyrics = !!(ch.subtitles || ch.lyrics);
  const hasVideo = state.media.kind === 'video' && state.media.instanceId === run.instanceId;
  const currentTurnTeam = run.mode === 'turns' ? state.teams.find((x) => x.id === run.teamIds[run.turnsIdx]) : null;

  return (
    <motion.div className="absolute inset-0 z-40 flex flex-col p-14 gap-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ background: `radial-gradient(ellipse at 50% 0%, ${hexA(color, 0.45)}, rgba(5,3,20,.94) 60%)`, backdropFilter: 'blur(8px)' }}>
      {state.media.instanceId === run.instanceId && state.media.kind === 'audio' && <SyncedMedia media={state.media} audible={audible} onTime={setMediaTime} />}

      {/* cabeçalho */}
      <div className="flex items-center gap-6">
        <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className="rounded-3xl flex items-center justify-center" style={{ width: 120, height: 120, background: color, fontSize: 70, boxShadow: `0 0 50px ${hexA(color, 0.8)}, inset 0 -8px 0 rgba(0,0,0,.25)` }}>
          {cat?.icon ?? '⭐'}
        </motion.div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 text-2xl font-bold uppercase tracking-widest" style={{ color }}>
            {cat ? l(cat.name) : ''}
            {run.kind === 'surprise' && run.surpriseType && <span className="px-4 py-1 rounded-full text-xl" style={{ background: '#f5b301', color: '#1a1200' }}>⭐ {surprise(run.surpriseType)}</span>}
            {run.kind === 'qualifier' && <span className="px-4 py-1 rounded-full text-xl bg-white/15 text-white">{t('drawTitle')}</span>}
            {run.kind === 'tiebreak' && <span className="px-4 py-1 rounded-full text-xl bg-white/15 text-white">{t('tie')}</span>}
          </div>
          <div className="tr-display text-7xl leading-tight truncate tr-glow-text">{ch.title}</div>
          <div className="text-2xl opacity-80 mt-1 flex items-center gap-3">
            <span className="px-3 py-0.5 rounded-lg bg-white/10">{mode(run.mode)}</span>
            {owner && run.kind === 'turn' && (
              <span className="flex items-center gap-2">
                <Pawn team={owner} size={34} style={state.project.theme.pawnStyle} /> {owner.name}
              </span>
            )}
            <span className="opacity-70">· {run.rewardPoints} {t('pts')}{run.rewardCells ? ` · +${run.rewardCells} ${t('cells')}` : ''}</span>
          </div>
        </div>
        {run.phase === 'active' && (
          <TimerRing deadline={run.deadline} total={(run.deadline - run.startedAt) / 1000} paused={state.paused} pausedAt={state.pausedAt} size={210} onTick={onTick} />
        )}
        {run.phase === 'judging' && <div className="tr-display text-5xl" style={{ color: 'var(--c-accent)' }}>{t('timeUp')}</div>}
      </div>

      {/* intro */}
      <AnimatePresence>
        {run.phase === 'intro' && (
          <motion.div key="intro" className="flex-1 flex flex-col items-center justify-center gap-6" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.4, opacity: 0 }}>
            <div className="text-5xl opacity-80 max-w-[1400px] text-center">{ch.description}</div>
            <div className="tr-display text-[220px] leading-none tr-glow-text" style={{ color: 'var(--c-accent)' }}>{Math.max(1, Math.ceil(introRem / 1000))}</div>
            <div className="tr-display text-5xl">{t('getReady')}</div>
          </motion.div>
        )}
      </AnimatePresence>

      {run.phase !== 'intro' && (
        <div className="flex-1 flex gap-10 min-h-0">
          <div className="flex-1 flex flex-col gap-6 min-w-0">
            {!hasVideo && <div className="text-[42px] leading-snug font-semibold">{ch.description}</div>}
            {ch.instructions && !hasVideo && !hasLyrics && <div className="text-3xl opacity-75">{ch.instructions}</div>}
            {currentTurnTeam && !revealed && (
              <div className="flex items-center gap-4 text-4xl tr-display" style={{ color: currentTurnTeam.color }}>
                <Pawn team={currentTurnTeam} size={60} style={state.project.theme.pawnStyle} active /> {currentTurnTeam.name}
              </div>
            )}
            {ch.hasSecret && !revealed && (
              <div className="tr-card px-8 py-6 text-4xl flex items-center gap-4 self-start">🤫 {t('secretWord')} → 📱 {t('captain')}</div>
            )}
            {hasVideo && (
              <div className="flex-1 min-h-0 rounded-3xl overflow-hidden bg-black relative">
                <SyncedMedia media={state.media} audible={audible} onTime={setMediaTime} className="w-full h-full object-contain" />
              </div>
            )}
            {hasLyrics && !hasVideo && (
              <div className="flex-1 flex items-center justify-center tr-card px-10">
                <Lyrics subtitles={ch.subtitles} lyrics={ch.lyrics} time={mediaTime} manualLine={state.media.lyricLine} />
              </div>
            )}
            {state.media.kind === 'audio' && !hasLyrics && state.media.instanceId === run.instanceId && (
              <div className="flex items-end gap-2 h-28">
                {Array.from({ length: 32 }, (_, i) => (
                  <motion.div key={i} className="flex-1 rounded-t-lg" style={{ background: i % 2 ? 'var(--c-primary)' : 'var(--c-secondary)' }}
                    animate={state.media.playing ? { height: ['20%', `${30 + ((i * 37) % 70)}%`, '25%'] } : { height: '12%' }}
                    transition={{ repeat: Infinity, duration: 0.5 + (i % 5) * 0.1, ease: 'easeInOut' }} />
                ))}
              </div>
            )}
            {ch.answerType === 'options' && (
              <div className="grid grid-cols-2 gap-5 mt-auto">
                {ch.options.map((o, i) => {
                  const isCorrect = revealed && ch.correctIndex === i;
                  const dim = revealed && !isCorrect;
                  const pickedBy = revealed && run.answers ? teams.filter((tm) => run.answers![tm.id]?.answer === i) : [];
                  return (
                    <motion.div key={i} className="rounded-3xl px-7 py-5 flex items-center gap-5 text-[40px] font-bold relative"
                      animate={{ opacity: dim ? 0.35 : 1, scale: isCorrect ? 1.04 : 1 }}
                      style={{ background: isCorrect ? 'var(--c-success)' : hexA(OPT_COLORS[i % 6], 0.9), color: isCorrect ? '#052e16' : '#fff', boxShadow: isCorrect ? '0 0 50px var(--c-success)' : 'inset 0 -6px 0 rgba(0,0,0,.25)' }}>
                      <span className="tr-display rounded-2xl bg-black/25 w-16 h-16 flex items-center justify-center shrink-0">{LETTERS[i]}</span>
                      <span className="leading-tight">{o}</span>
                      {pickedBy.length > 0 && (
                        <div className="ml-auto flex -space-x-3">{pickedBy.map((tm) => <Pawn key={tm.id} team={tm} size={40} style="ring" />)}</div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
            {ch.image && !hasVideo && !hasLyrics && (
              <div className="flex-1 min-h-0 flex items-center justify-center">
                <img src={ch.image} alt="" className="max-h-full max-w-full rounded-3xl object-contain" style={{ boxShadow: '0 20px 60px rgba(0,0,0,.6)' }} />
              </div>
            )}
            {revealed && ch.correctAnswer && ch.answerType !== 'options' && (
              <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-3xl px-8 py-5 text-5xl tr-display self-start" style={{ background: 'var(--c-success)', color: '#052e16' }}>
                {t('theAnswer')}: {ch.correctAnswer}
              </motion.div>
            )}
          </div>

          {/* equipas participantes */}
          <div className="w-[440px] flex flex-col gap-3 overflow-hidden">
            <div className="text-2xl uppercase tracking-widest opacity-70">
              {run.mode === 'single' ? t('nowPlaying') : run.mode === 'first' ? t('firstCorrect') : run.mode === 'turns' ? t('turnsMode') : t('everyone')}
            </div>
            {teams.map((tm, i) => {
              const res = run.results[tm.id];
              const answered = run.answered.includes(tm.id);
              const isFirst = revealed && run.mode === 'first' && res === 'success';
              return (
                <motion.div key={tm.id} layout initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.04 }}
                  className="rounded-2xl px-4 py-3 flex items-center gap-3 text-[26px] font-semibold"
                  style={{ background: res === 'success' ? hexA('#22c55e', 0.35) : res === 'fail' ? hexA('#ef4444', 0.25) : 'rgba(255,255,255,.07)', border: `2px solid ${run.mode === 'turns' && run.teamIds[run.turnsIdx] === tm.id && !revealed ? tm.color : 'transparent'}` }}>
                  <Pawn team={tm} size={40} style={state.project.theme.pawnStyle} />
                  <span className="truncate flex-1">{tm.name}</span>
                  {isFirst && <span className="text-xl">⚡1.º</span>}
                  {revealed && run.answers?.[tm.id] && <span className="text-lg opacity-70 tabular-nums">{(run.answers[tm.id].at / 1000).toFixed(1)}s</span>}
                  <span className="text-3xl w-10 text-center">{res === 'success' ? '✅' : res === 'fail' ? '❌' : answered ? '📩' : run.phase === 'active' && ch.answerType !== 'none' ? '…' : ''}</span>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}
