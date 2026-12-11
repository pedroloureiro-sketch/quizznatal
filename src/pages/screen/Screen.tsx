import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import type { PublicState } from '../../../shared/types';
import { rankTeams } from '../../../shared/ranking';
import { useGame, useNow } from '../../lib/socket';
import { LangScope, errorText, useI18n } from '../../lib/i18n';
import { ThemeScope } from '../../lib/theme';
import { Board } from '../../components/Board';
import { Pawn } from '../../components/Pawn';
import { Dice, Logo, Particles, Stage, fireConfetti } from '../../components/ui';
import { audioReady, play, setSfx, unlockAudio } from '../../lib/sfx';
import { joinBaseUrl } from '../../lib/api';
import { ChallengeOverlay } from './ChallengeOverlay';
import { DrawScreen, LeaderboardScreen, OpeningScreen, PodiumScreen, QrScreen, RulesScreen, TeamsScreen } from './Screens';

export default function ScreenPage() {
  const { code } = useParams();
  const game = useGame(code, 'screen');
  const s = game.state;
  if (!s) {
    return (
      <div className="h-full flex items-center justify-center text-3xl text-white/70">
        {game.error ? `⚠ ${game.error}` : '…'}
      </div>
    );
  }
  return (
    <LangScope lang={s.project.lang}>
      <ScreenInner s={s} onFx={game.onFx} connected={game.connected} />
    </LangScope>
  );
}

function ScreenInner({ s, onFx, connected }: { s: PublicState; onFx: ReturnType<typeof useGame>['onFx']; connected: boolean }) {
  const { t } = useI18n();
  const th = s.project.theme;
  const [soundOn, setSoundOn] = useState(audioReady());
  const [joinUrl, setJoinUrl] = useState('');
  const [diceShown, setDiceShown] = useState(false);
  useEffect(() => {
    void joinBaseUrl().then((b) => setJoinUrl(b + s.joinUrl));
  }, [s.joinUrl]);
  useEffect(() => setSfx({ enabled: s.sfx.enabled, volume: s.sfx.volume }), [s.sfx]);

  useEffect(
    () =>
      onFx((f) => {
        play(f.kind);
        if (f.kind === 'finish' && th.confetti) fireConfetti([th.primary, th.secondary, th.accent]);
        if (f.kind === 'correct' && th.confetti) fireConfetti([th.success, th.primary, '#ffffff']);
      }),
    [onFx, th],
  );
  // o dado aparece enquanto roda e fica visível um instante depois do resultado
  useEffect(() => {
    const ph = s.turn?.phase;
    if (ph === 'rolling') setDiceShown(true);
    else if (ph === 'moving') {
      play('diceResult');
      const id = setTimeout(() => setDiceShown(false), 1500);
      return () => clearTimeout(id);
    } else setDiceShown(false);
  }, [s.turn?.phase, s.turn?.id]);

  const enable = () => {
    unlockAudio();
    setSoundOn(true);
    document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  const onTick = useCallback(() => play('tick'), []);

  const screen = s.challenge ? 'board' : s.screen;
  return (
    <div className="h-full w-full" onClick={!soundOn ? enable : undefined}>
      <Stage>
        <ThemeScope theme={th} className="absolute inset-0 overflow-hidden">
          <Particles kind={th.particles} />
          <AnimatePresence mode="wait">
            <motion.div key={screen} className="absolute inset-0" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.45 }}>
              {screen === 'opening' && <OpeningScreen s={s} />}
              {screen === 'qr' && <QrScreen s={s} joinUrl={joinUrl} />}
              {screen === 'teams' && <TeamsScreen s={s} />}
              {screen === 'rules' && <RulesScreen s={s} />}
              {screen === 'draw' && <DrawScreen s={s} />}
              {screen === 'board' && <BoardScreen s={s} diceShown={diceShown} />}
              {screen === 'leaderboard' && <LeaderboardScreen s={s} />}
              {screen === 'podium' && <PodiumScreen s={s} />}
            </motion.div>
          </AnimatePresence>
          <AnimatePresence>{s.challenge && <ChallengeOverlay key={s.challenge.instanceId} state={s} audible={soundOn} onTick={onTick} />}</AnimatePresence>
          <AnimatePresence>
            {s.paused && (
              <motion.div className="absolute inset-0 z-50 bg-black/70 backdrop-blur flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="tr-display text-[140px] tr-glow-text tr-pulse">⏸ {t('paused')}</div>
              </motion.div>
            )}
          </AnimatePresence>
          {!connected && <div className="absolute top-4 right-4 z-50 px-4 py-2 rounded-full bg-red-600/80 text-xl">{t('reconnecting')}</div>}
        </ThemeScope>
      </Stage>
      {!soundOn && (
        <button className="fixed top-4 right-4 z-50 px-5 py-2.5 rounded-full bg-white/90 text-black font-bold shadow-2xl animate-pulse" onClick={enable}>
          🔊 {t('enableSound')}
        </button>
      )}
    </div>
  );
}

function GameClock({ s }: { s: PublicState }) {
  const now = useNow(1000);
  if (!s.endsAt) return null;
  const rem = Math.max(0, s.endsAt - (s.paused && s.pausedAt ? s.pausedAt : now));
  const m = Math.floor(rem / 60000);
  const sec = Math.floor((rem % 60000) / 1000);
  return (
    <div className={`tr-display text-5xl tabular-nums ${rem < 60000 ? 'text-[var(--c-danger)] tr-pulse' : ''}`}>
      ⏱ {String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
    </div>
  );
}

function BoardScreen({ s, diceShown }: { s: PublicState; diceShown: boolean }) {
  const { t } = useI18n();
  const th = s.project.theme;
  const turn = s.turn;
  const current = s.teams.find((x) => x.id === turn?.teamId);
  const { ranked } = rankTeams(s.teams, s.project.rules);
  const onStep = useCallback(() => play('step'), []);
  const orderTeams = (s.order.length ? s.order : s.teams.map((x) => x.id)).map((id) => s.teams.find((x) => x.id === id)!).filter(Boolean);
  return (
    <div className="absolute inset-0 flex flex-col">
      {/* topo */}
      <div className="h-[120px] px-10 flex items-center gap-8 border-b border-white/10" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.45), transparent)' }}>
        {th.logo ? <Logo src={th.logo} style={{ maxHeight: 80, maxWidth: 260 }} /> : <div className="tr-display text-4xl tr-glow-text" style={{ color: 'var(--c-primary)' }}>{th.openingTitle}</div>}
        <div className="flex-1 min-w-0">
          {current && s.status === 'playing' && (
            <motion.div key={turn?.id} initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex items-center gap-4">
              <Pawn team={current} size={64} style={th.pawnStyle} active />
              <div>
                <div className="text-xl uppercase tracking-widest opacity-70">{t('nowPlaying')}</div>
                <div className="tr-display text-5xl leading-none" style={{ color: current.color }}>{current.name}</div>
              </div>
            </motion.div>
          )}
        </div>
        <GameClock s={s} />
        {th.logo2 && <Logo src={th.logo2} style={{ maxHeight: 70 }} />}
      </div>

      <div className="flex-1 flex min-h-0">
        <div className="flex-1 relative flex items-center justify-center p-6">
          <Board board={s.board} categories={s.project.categories} teams={s.teams} width={1400} height={880} activeTeamId={turn?.teamId} boardStyle={th.boardStyle} pawnStyle={th.pawnStyle} onStep={onStep} />
        </div>
        {/* lateral */}
        <div className="w-[420px] p-6 pl-0 flex flex-col gap-3 overflow-hidden">
          <div className="text-xl uppercase tracking-widest opacity-70">{t('leaderboard')}</div>
          {ranked.slice(0, 10).map((tm, i) => {
            const isCur = tm.id === turn?.teamId;
            return (
              <motion.div key={tm.id} layout className="rounded-2xl px-4 py-2 flex items-center gap-3 text-2xl"
                style={{ background: isCur ? `color-mix(in srgb, ${tm.color} 35%, transparent)` : 'rgba(255,255,255,.06)', border: `2px solid ${isCur ? tm.color : 'transparent'}` }}>
                <span className="tr-display w-8 opacity-70">{i + 1}</span>
                <Pawn team={tm} size={36} style={th.pawnStyle} />
                <span className="flex-1 truncate font-semibold">{tm.name}</span>
                <span className="opacity-60 text-lg">{tm.finishedAt ? '🏁' : `#${tm.position}`}</span>
                <span className="tr-display w-16 text-right" style={{ color: 'var(--c-accent)' }}>{tm.points}</span>
              </motion.div>
            );
          })}
          <div className="mt-auto text-lg opacity-60 flex flex-wrap gap-1">
            {orderTeams.map((tm) => (
              <span key={tm.id} className={`${tm.id === turn?.teamId ? 'opacity-100' : 'opacity-50'}`}>{tm.pawn}</span>
            ))}
          </div>
        </div>
      </div>

      {/* faixa: capitão lança o dado */}
      <AnimatePresence>
        {turn?.phase === 'await_roll' && current && !s.challenge && (
          <motion.div key={turn.id} className="absolute left-1/2 bottom-10 -translate-x-1/2 z-20 tr-card px-12 py-6 flex items-center gap-6" initial={{ y: 200 }} animate={{ y: 0 }} exit={{ y: 200 }}
            style={{ borderColor: current.color, boxShadow: `0 0 60px ${current.color}` }}>
            <motion.span className="text-7xl" animate={{ rotate: [0, -15, 15, 0] }} transition={{ repeat: Infinity, duration: 1.2 }}>🎲</motion.span>
            <div>
              <div className="tr-display text-5xl" style={{ color: current.color }}>{current.name}</div>
              <div className="text-3xl opacity-85">{t('rollTheDice')}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* dado */}
      <AnimatePresence>
        {diceShown && turn && (
          <motion.div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-10 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Dice value={turn.roll} rolling={turn.phase === 'rolling'} size={300} />
            {turn.phase !== 'rolling' && turn.roll && (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="tr-display text-8xl tr-glow-text" style={{ color: 'var(--c-accent)' }}>
                +{turn.roll}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* casa surpresa / bónus */}
      <AnimatePresence>
        {turn?.phase === 'surprise' && !s.challenge && (
          <motion.div className="absolute inset-0 z-30 flex flex-col items-center justify-center" style={{ background: 'radial-gradient(circle, rgba(245,179,1,.55), rgba(0,0,0,.85) 70%)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="text-[260px]" animate={{ rotate: [0, 360], scale: [0.2, 1.2, 1] }} transition={{ duration: 1.4 }}>⭐</motion.div>
            <motion.div className="tr-display text-[130px] tr-glow-text" style={{ color: '#fde047' }} initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.5, type: 'spring' }}>
              {t('surpriseSquare')}
            </motion.div>
          </motion.div>
        )}
        {turn?.phase === 'bonus' && current && (
          <motion.div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="text-[220px]" animate={{ y: [0, -40, 0] }} transition={{ repeat: Infinity, duration: 0.8 }}>💎</motion.div>
            <div className="tr-display text-[110px] tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t('bonusSquare')}</div>
            <div className="tr-display text-5xl mt-4" style={{ color: current.color }}>{current.name} +{s.project.rules.bonusCellPoints} {t('pts')}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
