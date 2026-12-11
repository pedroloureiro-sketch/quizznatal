import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import type { PlayerPrivate, PublicState } from '../../shared/types';
import { rankTeams } from '../../shared/ranking';
import { playerTokenKey, useGame } from '../lib/socket';
import { LangScope, LangToggle, errorText, useI18n } from '../lib/i18n';
import { ThemeScope } from '../lib/theme';
import { Pawn } from '../components/Pawn';
import { Dice, Particles, TimerBar, Brand } from '../components/ui';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const OPT_COLORS = ['#3b82f6', '#ef4444', '#eab308', '#22c55e', '#a855f7', '#f97316'];

export default function PlayPage() {
  const { code = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const key = playerTokenKey(code);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(key));
  const game = useGame(code, 'player', token);

  // modo demo: ?claim=<teamId> assume a equipa fictícia como capitão
  const claim = params.get('claim');
  useEffect(() => {
    if (!claim || !game.connected) return;
    void game.emit<{ token: string }>('claim', { code, teamId: claim }).then((r) => {
      if (r.token) {
        localStorage.setItem(key, r.token);
        setToken(r.token);
      }
      params.delete('claim');
      setParams(params, { replace: true });
    });
  }, [claim, game.connected]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (game.error === 'invalid_token') {
      localStorage.removeItem(key);
      setToken(null);
    }
  }, [game.error, key]);

  const s = game.state;
  if (!s) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Brand />
        <div className="opacity-70">{game.error === 'session_not_found' ? '⚠ Sessão não encontrada / Session not found' : '…'}</div>
      </div>
    );
  }
  return (
    <LangScope lang={(localStorage.getItem('tr-lang') as 'pt' | 'en') || s.project.lang}>
      <ThemeScope theme={s.project.theme} className="min-h-full">
        <Particles kind={s.project.theme.particles === 'grid' ? 'stars' : s.project.theme.particles} count={18} />
        <div className="relative max-w-md mx-auto min-h-dvh flex flex-col">
          {!token || !game.me ? (
            <JoinForm s={s} code={code} emit={game.emit} onJoined={(tk) => {
              localStorage.setItem(key, tk);
              setToken(tk);
            }} waiting={!!token && !game.me} />
          ) : (
            <PlayerView s={s} me={game.me} emit={game.emit} onFx={game.onFx} connected={game.connected} onLeave={() => {
              localStorage.removeItem(key);
              setToken(null);
            }} />
          )}
        </div>
      </ThemeScope>
    </LangScope>
  );
}

type Emit = ReturnType<typeof useGame>['emit'];

function JoinForm({ s, code, emit, onJoined, waiting }: { s: PublicState; code: string; emit: Emit; onJoined: (t: string) => void; waiting: boolean }) {
  const { t } = useI18n();
  const mode = s.project.teamMode;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [teamId, setTeamId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [captain, setCaptain] = useState(mode === 'captain' && s.teams.length === 0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const teamHasCaptain = (id: string) => s.participantsLite.some((p) => p.teamId === id && p.isCaptain);
  if (waiting) return <div className="flex-1 flex items-center justify-center opacity-70">{t('reconnecting')}</div>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const r = await emit<{ token: string }>('join', { code, name, email, teamId: teamId || undefined, teamName, captain });
    setBusy(false);
    if (r.error) return setErr(errorText(r.error, t));
    onJoined(r.token);
  };
  return (
    <form onSubmit={submit} className="flex-1 flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between pt-2">
        <div>
          <div className="tr-display text-3xl tr-glow-text" style={{ color: 'var(--c-primary)' }}>{s.project.theme.openingTitle}</div>
          <div className="text-sm opacity-70">{s.project.client} · {s.project.name}</div>
        </div>
        <LangToggle />
      </div>
      <div className="tr-card p-5 flex flex-col gap-4">
        <div className="tr-display text-xl">{t('joinTitle')}</div>
        {!s.registrationOpen && <div className="text-[var(--c-danger)] font-semibold">{t('registrationClosed')}</div>}
        <label className="flex flex-col gap-1">
          <span className="text-sm opacity-80">{t('yourName')}</span>
          <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl px-4 py-3 bg-black/30 border border-white/15 text-lg" autoComplete="given-name" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm opacity-80">{t('emailOptional')}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl px-4 py-3 bg-black/30 border border-white/15" autoComplete="email" />
        </label>

        {mode === 'captain' && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setCaptain(true)} className={`rounded-xl py-3 font-semibold border ${captain ? 'bg-white/20 border-white/60' : 'border-white/15'}`}>👑 {t('createTeam')}</button>
            <button type="button" disabled={!s.teams.length} onClick={() => setCaptain(false)} className={`rounded-xl py-3 font-semibold border ${!captain ? 'bg-white/20 border-white/60' : 'border-white/15'}`}>{t('joinTeam')}</button>
          </div>
        )}
        {mode === 'captain' && captain && (
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-80">{t('teamName')}</span>
            <input required maxLength={30} value={teamName} onChange={(e) => setTeamName(e.target.value)} className="rounded-xl px-4 py-3 bg-black/30 border border-white/15 text-lg" />
          </label>
        )}
        {(mode === 'predefined' || (mode === 'captain' && !captain)) && (
          <div className="flex flex-col gap-2">
            <span className="text-sm opacity-80">{t('chooseTeam')}</span>
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
              {s.teams.map((tm) => (
                <button type="button" key={tm.id} onClick={() => setTeamId(tm.id)} className="rounded-xl p-2 flex items-center gap-2 text-left text-sm font-semibold border-2 transition"
                  style={{ borderColor: teamId === tm.id ? tm.color : 'transparent', background: teamId === tm.id ? `color-mix(in srgb, ${tm.color} 30%, transparent)` : 'rgba(255,255,255,.06)' }}>
                  <Pawn team={tm} size={28} style="ring" />
                  <span className="truncate">{tm.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {mode !== 'captain' && (
          <label className="flex items-start gap-3 rounded-xl p-3 bg-black/20">
            <input type="checkbox" className="mt-1 w-5 h-5 accent-[var(--c-primary)]" checked={captain} disabled={mode === 'predefined' && !!teamId && teamHasCaptain(teamId)} onChange={(e) => setCaptain(e.target.checked)} />
            <span>
              <b>👑 {t('iAmCaptain')}</b>
              <span className="block text-sm opacity-70">{mode === 'predefined' && teamId && teamHasCaptain(teamId) ? t('captainTaken') : t('captainHint')}</span>
            </span>
          </label>
        )}
        {err && <div className="text-[var(--c-danger)] font-semibold">{err}</div>}
        <button className="tr-btn text-xl py-4" disabled={busy || !s.registrationOpen || !name.trim()}>{t('enter')} →</button>
      </div>
      <div className="mt-auto text-center opacity-50 text-xs pb-4">Team Race · by Experience Sport</div>
    </form>
  );
}

function PlayerView({ s, me, emit, onFx, connected, onLeave }: { s: PublicState; me: PlayerPrivate; emit: Emit; onFx: ReturnType<typeof useGame>['onFx']; connected: boolean; onLeave: () => void }) {
  const { t } = useI18n();
  const team = me.team ? s.teams.find((x) => x.id === me.team!.id) ?? me.team : null;
  const turn = s.turn;
  const current = s.teams.find((x) => x.id === turn?.teamId);
  const myTurn = !!team && turn?.teamId === team.id && s.status === 'playing';
  const { ranked, ranks } = useMemo(() => rankTeams(s.teams, s.project.rules), [s.teams, s.project.rules]);
  const myRank = team ? ranks[ranked.findIndex((x) => x.id === team.id)] : null;
  const [rollBusy, setRollBusy] = useState(false);
  const [toast, setToastRaw] = useState('');
  const setToast = (m: string) => {
    setToastRaw(m);
    setTimeout(() => setToastRaw(''), 2500);
  };

  useEffect(
    () =>
      onFx((f) => {
        if (f.kind === 'turn' && f.data.teamId === team?.id) navigator.vibrate?.([120, 80, 120]);
        if (f.kind === 'challenge') navigator.vibrate?.(60);
      }),
    [onFx, team?.id],
  );

  const roll = async () => {
    if (!turn) return;
    setRollBusy(true);
    navigator.vibrate?.(40);
    const r = await emit('roll', { turnId: turn.id });
    setRollBusy(false);
    if (r.error) setToast(r.error);
  };

  const run = s.challenge;
  const inChallenge = !!run && !!team && run.teamIds.includes(team.id);
  const myResult = run && team ? run.results[team.id] : null;

  return (
    <div className="flex-1 flex flex-col p-4 gap-4">
      {/* cabeçalho da equipa */}
      <div className="tr-card p-4 flex items-center gap-3" style={{ borderTop: team ? `6px solid ${team.color}` : undefined }}>
        {team ? <Pawn team={team} size={54} style={s.project.theme.pawnStyle} active={myTurn} /> : <div className="text-4xl">⏳</div>}
        <div className="flex-1 min-w-0">
          <div className="tr-display text-xl truncate" style={{ color: team?.color }}>{team?.name ?? t('waitingTeams')}</div>
          <div className="text-sm opacity-75 truncate">{me.participant.name}{me.isCaptain ? ` · 👑 ${t('captain')}` : ''}</div>
        </div>
        {team && (
          <div className="text-right">
            <div className="tr-display text-2xl" style={{ color: 'var(--c-accent)' }}>{team.points}</div>
            <div className="text-xs opacity-70">{t('pts')}</div>
          </div>
        )}
      </div>
      {!connected && <div className="text-center text-sm rounded-xl bg-red-500/30 py-1">{t('reconnecting')}</div>}
      {s.paused && <div className="text-center tr-display text-xl rounded-xl bg-white/10 py-2">⏸ {t('paused')}</div>}

      {team && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label={t('position')} value={team.finishedAt ? '🏁' : `${team.position}/${s.board.length - 1}`} />
          <Stat label={t('rank')} value={myRank ? `${myRank}.º` : '–'} />
          <Stat label={t('order')} value={s.order.indexOf(team.id) >= 0 ? `${s.order.indexOf(team.id) + 1}.º` : '–'} />
        </div>
      )}

      <AnimatePresence mode="wait">
        {run && run.phase !== 'intro' ? (
          <motion.div key={run.instanceId + run.phase} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-3">
            <ChallengePanel s={s} me={me} emit={emit} inChallenge={inChallenge} result={myResult} />
          </motion.div>
        ) : run ? (
          <motion.div key="intro" className="tr-card p-6 text-center" initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
            <div className="text-5xl mb-2">{s.project.categories.find((c) => c.key === run.data.categoryKey)?.icon}</div>
            <div className="tr-display text-2xl">{run.data.title}</div>
            <div className="opacity-70 mt-2">{t('getReady')}</div>
          </motion.div>
        ) : s.status === 'playing' && turn ? (
          <motion.div key={'turn' + turn.id + turn.phase} className="flex flex-col items-center gap-4 py-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {myTurn && turn.phase === 'await_roll' ? (
              <>
                <div className="tr-display text-3xl text-center tr-pulse" style={{ color: team?.color }}>{t('yourTurn')}</div>
                {me.canRoll ? (
                  <motion.button whileTap={{ scale: 0.9 }} onClick={roll} disabled={rollBusy} className="tr-btn w-56 h-56 rounded-full! text-2xl flex-col" style={{ borderRadius: '50%', boxShadow: `0 0 60px ${team?.color}, inset 0 -10px 0 rgba(0,0,0,.25)` }}>
                    <span className="text-7xl">🎲</span>
                    {rollBusy ? t('rolling') : t('rollDice')}
                  </motion.button>
                ) : (
                  <div className="text-center opacity-80 px-4">{t('onlyCaptain')}</div>
                )}
              </>
            ) : turn.phase === 'rolling' || (turn.phase === 'moving' && turn.roll) ? (
              <>
                <Dice value={turn.roll} rolling={turn.phase === 'rolling'} size={130} />
                {current && <div className="text-center opacity-85">{current.name}{turn.phase === 'moving' ? ` · +${turn.roll}` : ''}</div>}
              </>
            ) : (
              <div className="tr-card w-full p-5 flex items-center gap-3">
                <span className="opacity-70">{t('waitingFor')}</span>
                {current && <Pawn team={current} size={36} style="ring" />}
                <b className="truncate" style={{ color: current?.color }}>{current?.name}</b>
              </div>
            )}
          </motion.div>
        ) : s.status === 'finished' ? (
          <motion.div key="end" className="tr-card p-6 text-center flex flex-col gap-2" initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
            <div className="text-6xl">🏆</div>
            <div className="tr-display text-2xl">{t('gameOver')}</div>
            {myRank && <div className="tr-display text-4xl" style={{ color: 'var(--c-accent)' }}>{myRank}.º</div>}
          </motion.div>
        ) : (
          <motion.div key="wait" className="tr-card p-6 text-center opacity-90" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="text-5xl mb-2 tr-pulse">🚦</div>
            {team ? t('waitingStart') : t('waitingTeams')}
          </motion.div>
        )}
      </AnimatePresence>

      {/* elementos da equipa */}
      {team && (
        <details className="tr-card px-4 py-3">
          <summary className="cursor-pointer font-semibold">{t('members')} ({s.participantsLite.filter((p) => p.teamId === team.id).length || team.memberNames.length})</summary>
          <div className="flex flex-wrap gap-2 mt-3">
            {(s.participantsLite.filter((p) => p.teamId === team.id).length
              ? s.participantsLite.filter((p) => p.teamId === team.id).map((p) => `${p.isCaptain ? '👑 ' : ''}${p.name}${p.connected ? '' : ' ·'}`)
              : team.memberNames
            ).map((n, i) => <span key={i} className="px-3 py-1 rounded-full bg-white/10 text-sm">{n}</span>)}
          </div>
        </details>
      )}

      {/* classificação */}
      <details className="tr-card px-4 py-3" open={s.status === 'finished'}>
        <summary className="cursor-pointer font-semibold">{t('leaderboard')}</summary>
        <div className="flex flex-col gap-1 mt-3">
          {ranked.map((tm, i) => (
            <div key={tm.id} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${tm.id === team?.id ? 'bg-white/15' : ''}`}>
              <span className="w-7 opacity-70">{ranks[i]}.</span>
              <Pawn team={tm} size={22} style="ring" />
              <span className="flex-1 truncate">{tm.name}</span>
              <span className="opacity-60 text-xs">{tm.finishedAt ? '🏁' : `#${tm.position}`}</span>
              <b className="w-10 text-right">{tm.points}</b>
            </div>
          ))}
        </div>
      </details>

      <div className="mt-auto flex items-center justify-between text-xs opacity-60 pb-2">
        <button onClick={() => confirm(t('leaveGame') + '?') && onLeave()}>{t('leaveGame')}</button>
        <LangToggle />
      </div>
      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-black/80 px-4 py-2 rounded-xl text-sm">{toast}</div>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="tr-card py-2">
      <div className="tr-display text-lg">{value}</div>
      <div className="text-[11px] uppercase tracking-wider opacity-60">{label}</div>
    </div>
  );
}

function ChallengePanel({ s, me, emit, inChallenge, result }: { s: PublicState; me: PlayerPrivate; emit: Emit; inChallenge: boolean; result: 'success' | 'fail' | null }) {
  const { t, mode } = useI18n();
  const run = s.challenge!;
  const ch = run.data;
  const cat = s.project.categories.find((c) => c.key === ch.categoryKey);
  const [text, setText] = useState('');
  const [sending, setSending] = useState<number | string | null>(null);
  const [err, setErr] = useState('');
  const revealed = run.phase === 'reveal';
  const send = useCallback(async (answer: number | string) => {
    setSending(answer);
    setErr('');
    navigator.vibrate?.(30);
    const r = await emit('answer', { instanceId: run.instanceId, answer });
    if (r.error) {
      setErr(r.error);
      setSending(null);
    }
  }, [emit, run.instanceId]);
  const my = me.myAnswer;
  const picked = my?.answer ?? sending;

  return (
    <>
      <div className="tr-card p-4 flex flex-col gap-2" style={{ borderLeft: `6px solid ${cat?.color}` }}>
        <div className="flex items-center gap-2 text-sm opacity-80">
          <span className="text-xl">{cat?.icon}</span> {mode(run.mode)}
        </div>
        <div className="tr-display text-xl leading-tight">{ch.title}</div>
        <div className="text-[15px] opacity-90">{ch.description}</div>
        {ch.instructions && <div className="text-sm opacity-70">{ch.instructions}</div>}
        {run.phase === 'active' && <TimerBar deadline={run.deadline} total={(run.deadline - run.startedAt) / 1000} paused={s.paused} pausedAt={s.pausedAt} />}
      </div>

      {me.secret && <SecretCard secret={me.secret} />}

      {!inChallenge && !revealed && <div className="text-center opacity-75 px-4">{t('notParticipating')}</div>}

      {inChallenge && ch.answerType === 'options' && (
        <div className="grid grid-cols-1 gap-2">
          {ch.options.map((o, i) => {
            const isPicked = picked === i;
            const isCorrect = revealed && ch.correctIndex === i;
            return (
              <motion.button key={i} whileTap={{ scale: 0.97 }} disabled={!me.canAnswer || sending !== null} onClick={() => send(i)}
                className="rounded-2xl px-4 py-4 flex items-center gap-3 text-left text-lg font-bold transition disabled:cursor-default"
                style={{
                  background: isCorrect ? 'var(--c-success)' : OPT_COLORS[i % 6], color: isCorrect ? '#052e16' : '#fff',
                  opacity: (my || sending !== null || revealed) && !isPicked && !isCorrect ? 0.35 : 1,
                  outline: isPicked ? '4px solid #fff' : 'none', boxShadow: 'inset 0 -5px 0 rgba(0,0,0,.25)',
                }}>
                <span className="tr-display w-10 h-10 rounded-xl bg-black/25 flex items-center justify-center shrink-0">{LETTERS[i]}</span>
                {o}
              </motion.button>
            );
          })}
        </div>
      )}
      {inChallenge && ch.answerType === 'text' && !my && me.canAnswer && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send(text.trim()); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('typeAnswer')} className="flex-1 rounded-xl px-4 py-3 bg-black/30 border border-white/15 text-lg" />
          <button className="tr-btn" disabled={sending !== null}>{t('send')}</button>
        </form>
      )}
      {inChallenge && ch.answerType !== 'none' && !me.isCaptain && !revealed && <div className="text-center text-sm opacity-70">{t('onlyCaptain')}</div>}
      {inChallenge && ch.answerType === 'none' && !revealed && <div className="tr-card p-4 text-center">🎭 {t('stageChallenge')}</div>}
      {(my || sending !== null) && !revealed && !err && (
        <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="rounded-2xl p-4 text-center font-bold" style={{ background: 'color-mix(in srgb, var(--c-success) 25%, transparent)' }}>
          ✅ {t('answerSent')} <span className="block text-sm font-normal opacity-80">{t('waitingReveal')}</span>
        </motion.div>
      )}
      {err && <div className="text-center text-[var(--c-danger)]">{err}</div>}
      {revealed && inChallenge && (
        <motion.div initial={{ scale: 0.5, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} className="rounded-3xl p-6 text-center tr-display text-3xl"
          style={{ background: result === 'success' ? 'var(--c-success)' : 'var(--c-danger)', color: '#111' }}>
          {result === 'success' ? `🎉 ${t('success')}` : `😬 ${t('failed')}`}
          {ch.correctAnswer && <div className="text-base font-sans font-bold mt-2 opacity-80">{t('theAnswer')}: {ch.correctAnswer}</div>}
        </motion.div>
      )}
    </>
  );
}

function SecretCard({ secret }: { secret: string }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <div className="tr-card p-4 flex flex-col items-center gap-2 select-none"
      onPointerDown={() => { clearTimeout(timer.current); setShow(true); }}
      onPointerUp={() => { timer.current = setTimeout(() => setShow(false), 400); }}
      onPointerLeave={() => setShow(false)}
      onContextMenu={(e) => e.preventDefault()}>
      <div className="text-sm uppercase tracking-widest opacity-70">🤫 {t('secretWord')}</div>
      <div className={`tr-display text-2xl text-center min-h-16 flex items-center transition ${show ? '' : 'blur-lg'}`}>{secret}</div>
      <div className="text-xs opacity-70">{t('holdToReveal')} · {t('secretHint')}</div>
    </div>
  );
}
