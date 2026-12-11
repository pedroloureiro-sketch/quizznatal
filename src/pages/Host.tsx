import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Pause, Play as PlayIcon, SkipForward, Dice5, Eye, Flag, RotateCcw, Volume2, VolumeX, Bot, Plus, Minus, ExternalLink, Sparkles, Trophy, Crown, Rewind, FastForward,
  Check, X, QrCode, MonitorPlay, Timer, Users, ChevronUp, ChevronDown, Shuffle,
} from 'lucide-react';
import type { HostState, ScreenKey, SurpriseType, Team } from '../../shared/types';
import { rankTeams } from '../../shared/ranking';
import { useGame, useNow } from '../lib/socket';
import { useI18n } from '../lib/i18n';
import { ThemeScope } from '../lib/theme';
import { auth, joinBaseUrl } from '../lib/api';
import { Board } from '../components/Board';
import { Pawn } from '../components/Pawn';
import { QR, TimerBar, useToast, Modal } from '../components/ui';

const SCREENS: Array<[ScreenKey, string]> = [
  ['opening', 'Abertura'], ['qr', 'QR Code'], ['teams', 'Equipas'], ['rules', 'Regras'], ['draw', 'Sorteio'], ['board', 'Tabuleiro'], ['leaderboard', 'Classificação'], ['podium', 'Pódio'],
];
const SURPRISES: SurpriseType[] = ['flash_quiz', 'music', 'mime', 'figures', 'duel', 'bonus'];
const PHASE_LABEL: Record<string, string> = {
  await_roll: 'À espera do dado', rolling: 'Dado a rodar', moving: 'Peão em movimento', surprise: 'Casa surpresa', bonus: 'Casa bónus', challenge: 'Desafio', reveal: 'Revelação', done: 'Terminado', returning: 'A regressar',
};
const STATUS_LABEL: Record<string, string> = { lobby: 'Inscrições', draw: 'Sorteio', playing: 'Em jogo', finished: 'Terminado' };

export default function HostPage() {
  const { code } = useParams();
  const nav = useNavigate();
  useEffect(() => {
    if (!auth.token) nav(`/login?next=/host/${code}`);
  }, [code, nav]);
  const game = useGame(code, 'host');
  const h = game.host;
  const toast = useToast();
  const act = async (type: string, payload?: Record<string, unknown>) => {
    const r = await game.hostAction(type, payload);
    if (r.error) toast.show(`⚠ ${r.error}`);
    return r;
  };
  if (game.error === 'unauthorized') return <div className="bo h-full flex items-center justify-center">Sem permissão. <Link className="underline ml-2" to={`/login?next=/host/${code}`}>Entrar</Link></div>;
  if (!h) return <div className="bo h-full flex items-center justify-center text-white/60">{game.error ? `⚠ ${game.error}` : 'A ligar à sessão…'}</div>;
  return (
    <div className="bo min-h-full bg-[#0d0a1f] text-[#eef0ff] flex flex-col">
      <TopBar h={h} act={act} connected={game.connected} />
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(380px,460px)_1fr_minmax(340px,420px)] gap-4 p-4">
        <div className="flex flex-col gap-4">
          {h.status !== 'playing' && h.status !== 'finished' && <SetupPanel h={h} act={act} />}
          {h.status === 'finished' && <FinishedPanel h={h} act={act} />}
          {h.challengeFull ? <ChallengePanel h={h} act={act} /> : h.status === 'playing' && <TurnPanel h={h} act={act} />}
          {(h.status === 'playing' || h.status === 'draw') && <SpecialsPanel h={h} act={act} />}
        </div>
        <div className="flex flex-col gap-4 min-w-0">
          <ScreensPanel h={h} act={act} />
          <BoardPanel h={h} act={act} />
          <LogPanel h={h} />
        </div>
        <div className="flex flex-col gap-4">
          <TeamsPanel h={h} act={act} />
        </div>
      </div>
      {toast.node}
    </div>
  );
}

type Act = (type: string, payload?: Record<string, unknown>) => Promise<{ error?: string }>;

function Panel({ title, icon, children, right, className = '' }: { title: string; icon?: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`bo-card p-4 ${className}`}>
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h2 className="font-bold uppercase tracking-wider text-sm text-[#c4b5fd] flex-1">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function GameClock({ h }: { h: HostState }) {
  const now = useNow(1000);
  if (!h.endsAt) return null;
  const rem = Math.max(0, h.endsAt - (h.paused && h.pausedAt ? h.pausedAt : now));
  return <span className="tabular-nums font-mono">⏱ {String(Math.floor(rem / 60000)).padStart(2, '0')}:{String(Math.floor((rem % 60000) / 1000)).padStart(2, '0')}</span>;
}

function TopBar({ h, act, connected }: { h: HostState; act: Act; connected: boolean }) {
  const [qr, setQr] = useState(false);
  const [base, setBase] = useState('');
  useEffect(() => void joinBaseUrl().then(setBase), []);
  const online = h.participantsFull.filter((p) => p.connected).length;
  return (
    <header className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-white/10 bg-[#120e2a] sticky top-0 z-30">
      <Link to={`/backoffice/projects/${h.projectId}`} className="font-[Russo_One] text-lg text-[#a78bfa]">TEAM RACE</Link>
      <div className="flex flex-col leading-tight">
        <span className="font-semibold">{h.project.client} · {h.project.name}</span>
        <span className="text-xs text-white/60">Sessão <b className="text-[#facc15] tracking-widest">{h.code}</b> · {STATUS_LABEL[h.status]} · {h.participantCount} inscritos ({online} ligados)</span>
      </div>
      <span className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-green-400' : 'bg-red-500 animate-pulse'}`} title={connected ? 'Ligado' : 'Sem ligação'} />
      <div className="text-lg"><GameClock h={h} /></div>
      <div className="flex-1" />
      <button className="bo-btn" onClick={() => setQr(true)}><QrCode size={16} /> QR</button>
      <a className="bo-btn" href={`/screen/${h.code}`} target="_blank" rel="noreferrer"><MonitorPlay size={16} /> Projeção <ExternalLink size={12} /></a>
      <button className="bo-btn" onClick={() => act('sfx', { enabled: !h.sfx.enabled })} title="Efeitos sonoros">{h.sfx.enabled ? <Volume2 size={16} /> : <VolumeX size={16} />} SFX</button>
      <input type="range" min={0} max={1} step={0.05} value={h.sfx.volume} onChange={(e) => act('sfx', { volume: Number(e.target.value) })} className="w-20 accent-violet-500" title="Volume SFX" />
      <button className={`bo-btn ${h.bots ? 'ok' : ''}`} onClick={() => act('bots', { enabled: !h.bots })} title="Equipas sem capitão ligado jogam automaticamente"><Bot size={16} /> Bots {h.bots ? 'ON' : 'OFF'}</button>
      {h.paused ? (
        <button className="bo-btn ok" onClick={() => act('resume')}><PlayIcon size={16} /> Retomar</button>
      ) : (
        <button className="bo-btn" onClick={() => act('pause')} disabled={h.status !== 'playing'}><Pause size={16} /> Pausa geral</button>
      )}
      <button className="bo-btn danger" onClick={() => confirm('Terminar o evento e mostrar o pódio?') && act('finish')} disabled={h.status === 'finished'}><Flag size={16} /> Terminar</button>
      <Modal open={qr} onClose={() => setQr(false)} title="Inscrição">
        <div className="flex flex-col items-center gap-3">
          <QR text={base + h.joinUrl} size={280} />
          <a className="underline break-all text-center" href={h.joinUrl} target="_blank" rel="noreferrer">{base + h.joinUrl}</a>
          <div className="text-sm text-white/60">Código: <b className="text-[#facc15] tracking-widest text-lg">{h.code}</b></div>
        </div>
      </Modal>
    </header>
  );
}

function ScreensPanel({ h, act }: { h: HostState; act: Act }) {
  return (
    <Panel title="Ecrã de projeção" icon={<MonitorPlay size={16} />} right={<span className="text-xs text-white/50">{h.challenge ? 'Desafio em curso sobrepõe-se' : ''}</span>}>
      <div className="flex flex-wrap gap-2">
        {SCREENS.map(([k, label]) => (
          <button key={k} className={`bo-btn sm ${h.screen === k ? 'primary' : ''}`} onClick={() => act('screen', { screen: k })}>{label}</button>
        ))}
      </div>
    </Panel>
  );
}

function SetupPanel({ h, act }: { h: HostState; act: Act }) {
  const [manual, setManual] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  useEffect(() => setOrder(h.order.length === h.teams.length ? h.order : h.teams.map((t) => t.id)), [h.order, h.teams]);
  const move = (i: number, d: number) => {
    const o = [...order];
    const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    setOrder(o);
  };
  const unassigned = h.participantsFull.filter((p) => !p.teamId).length;
  return (
    <Panel title="Preparação" icon={<Users size={16} />}>
      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={h.registrationOpen} onChange={(e) => act('registration', { open: e.target.checked })} className="accent-violet-500 w-4 h-4" />
          Inscrições abertas
        </label>
        {h.project.teamMode === 'random' && (
          <div className="rounded-xl bg-white/5 p-3 text-sm flex flex-col gap-2">
            <div>Formação aleatória · {h.participantCount} participantes · {unassigned} sem equipa</div>
            <button className="bo-btn" onClick={() => act('formTeams')} disabled={!h.participantCount}><Shuffle size={16} /> Formar equipas equilibradas</button>
          </div>
        )}
        <div className="rounded-xl bg-white/5 p-3 flex flex-col gap-2">
          <div className="text-sm font-semibold">Ordem de jogo <span className="text-white/50 font-normal">(modo do projeto: {h.project.orderMode === 'random' ? 'sorteio' : h.project.orderMode === 'manual' ? 'manual' : 'quiz de qualificação'})</span></div>
          <div className="flex flex-wrap gap-2">
            <button className="bo-btn primary" onClick={() => act('draw')} disabled={!h.teams.length}><Shuffle size={16} /> Sorteio animado</button>
            <button className="bo-btn" onClick={() => setManual((v) => !v)}>Ordenação manual</button>
            <button className="bo-btn" onClick={() => act('qualifier')} disabled={!!h.challenge || !h.teams.length}>🧠 Quiz de qualificação</button>
          </div>
          {manual && (
            <div className="flex flex-col gap-1">
              {order.map((id, i) => {
                const t = h.teams.find((x) => x.id === id);
                if (!t) return null;
                return (
                  <div key={id} className="flex items-center gap-2 text-sm bg-black/20 rounded-lg px-2 py-1">
                    <span className="w-6 text-white/50">{i + 1}.</span><span>{t.pawn}</span><span className="flex-1 truncate">{t.name}</span>
                    <button onClick={() => move(i, -1)}><ChevronUp size={16} /></button>
                    <button onClick={() => move(i, 1)}><ChevronDown size={16} /></button>
                  </div>
                );
              })}
              <button className="bo-btn sm primary self-start mt-1" onClick={() => act('setOrder', { order }).then(() => act('screen', { screen: 'draw' }))}>Confirmar ordem</button>
            </div>
          )}
          {h.order.length > 0 && (
            <div className="text-xs text-white/60">Ordem atual: {h.order.map((id) => h.teams.find((t) => t.id === id)?.name).join(' → ')}</div>
          )}
        </div>
        <button className="bo-btn ok justify-center py-3 text-base" onClick={() => act('start')} disabled={!h.teams.length || !!h.challenge}>
          🚦 Iniciar jogo
        </button>
        <p className="text-xs text-white/50">Sem ordem definida, o sistema sorteia automaticamente ao iniciar. Teste com bots ligados e sem participantes reais.</p>
      </div>
    </Panel>
  );
}

function FinishedPanel({ h, act }: { h: HostState; act: Act }) {
  return (
    <Panel title="Jogo terminado" icon={<Trophy size={16} />}>
      <div className="flex flex-col gap-2">
        {h.tie && <div className="text-amber-300 text-sm">Empate no primeiro lugar após os critérios configurados.</div>}
        {h.tie && h.project.rules.tiebreakChallenge && <button className="bo-btn primary" onClick={() => act('tiebreak')}>⚔️ Desafio de desempate</button>}
        <button className="bo-btn" onClick={() => act('screen', { screen: 'podium' })}>🏆 Mostrar pódio</button>
        <button className="bo-btn" onClick={() => act('screen', { screen: 'leaderboard' })}>📊 Classificação</button>
        <button className="bo-btn danger" onClick={() => confirm('Reiniciar o jogo (mantém equipas e participantes)?') && act('reset')}><RotateCcw size={16} /> Reiniciar jogo</button>
      </div>
    </Panel>
  );
}

function TurnPanel({ h, act }: { h: HostState; act: Act }) {
  const turn = h.turn;
  const team = h.teams.find((t) => t.id === turn?.teamId);
  const capConnected = team?.captainId ? h.participantsFull.find((p) => p.id === team.captainId)?.connected : false;
  return (
    <Panel title="Turno atual" icon={<Dice5 size={16} />}>
      {turn && team ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Pawn team={team} size={48} style="token" active />
            <div className="flex-1">
              <div className="font-bold text-lg" style={{ color: team.color }}>{team.name}</div>
              <div className="text-xs text-white/60">Turno #{turn.number} · {PHASE_LABEL[turn.phase]} · capitão {capConnected ? '🟢 ligado' : team.bot || h.bots ? '🤖 bot' : '🔴 offline'}</div>
            </div>
            {turn.roll && <div className="text-4xl font-black text-[#facc15]">🎲{turn.roll}</div>}
          </div>
          {turn.roll && <div className="text-sm text-white/70">Casa {turn.from} → {turn.to}{turn.rolledBy ? ` · lançado por ${turn.rolledBy === 'captain' ? 'capitão' : turn.rolledBy === 'host' ? 'animador' : 'bot'}` : ''}</div>}
          <div className="flex flex-wrap gap-2">
            <button className="bo-btn primary" disabled={turn.phase !== 'await_roll' || h.paused} onClick={() => act('roll')}><Dice5 size={16} /> Lançar pelo capitão</button>
            <button className="bo-btn" onClick={() => confirm('Saltar o turno desta equipa?') && act('skipTurn')}><SkipForward size={16} /> Saltar turno</button>
          </div>
        </div>
      ) : (
        <div className="text-white/50 text-sm">—</div>
      )}
    </Panel>
  );
}

function ChallengePanel({ h, act }: { h: HostState; act: Act }) {
  const { mode, surprise } = useI18n();
  const run = h.challengeFull!;
  const ch = run.data;
  const cat = h.project.categories.find((c) => c.key === ch.categoryKey);
  const teams = run.teamIds.map((id) => h.teams.find((t) => t.id === id)).filter(Boolean) as Team[];
  const media = h.media.instanceId === run.instanceId && h.media.url;
  const manualLyrics = !!ch.lyrics && !ch.subtitles;
  return (
    <Panel title={`Desafio · ${run.kind === 'turn' ? 'turno' : run.kind === 'surprise' ? 'surpresa' : run.kind === 'qualifier' ? 'qualificação' : 'desempate'}`} icon={<Sparkles size={16} />}
      right={<span className="text-xs px-2 py-0.5 rounded-full bg-white/10">{{ intro: 'Introdução', active: 'A decorrer', judging: 'Validação', reveal: 'Revelado' }[run.phase]}</span>}>
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0" style={{ background: cat?.color }}>{cat?.icon}</div>
          <div className="min-w-0">
            <div className="font-bold leading-tight">{ch.title}</div>
            <div className="text-xs text-white/60">{mode(run.mode)}{run.surpriseType ? ` · ${surprise(run.surpriseType)}` : ''} · {run.rewardPoints} pts{run.rewardCells ? ` · +${run.rewardCells} casas` : ''} · {ch.timeLimit}s</div>
          </div>
        </div>
        {run.phase === 'active' && <TimerBar deadline={run.deadline} total={(run.deadline - run.startedAt) / 1000} paused={h.paused} pausedAt={h.pausedAt} />}
        <div className="flex flex-wrap gap-2">
          <button className="bo-btn sm" onClick={() => act('addTime', { seconds: 10 })}><Timer size={14} /> +10s</button>
          <button className="bo-btn sm" onClick={() => act('restartTimer')} disabled={run.phase === 'reveal' || run.phase === 'intro'}><RotateCcw size={14} /> Reiniciar tempo</button>
          <button className="bo-btn sm danger" onClick={() => confirm('Anular este desafio?') && act('cancelChallenge')}>Anular</button>
        </div>

        <div className="rounded-xl bg-[#2a1d0a] border border-amber-500/30 p-3 text-sm flex flex-col gap-1">
          <div className="text-amber-300 font-semibold text-xs uppercase tracking-wider">Privado — só o animador vê</div>
          {ch.answerType === 'options' && ch.correctIndex != null && <div>✅ <b>{['A', 'B', 'C', 'D', 'E', 'F'][ch.correctIndex]}) {ch.options[ch.correctIndex]}</b></div>}
          {ch.answerType === 'text' && <div>✅ <b>{ch.correctAnswer || ch.acceptedAnswers.join(' / ')}</b></div>}
          {ch.secret && <div>🤫 Segredo: <b>{ch.secret}</b></div>}
          {ch.hostNotes && <div className="text-white/80">📝 {ch.hostNotes}</div>}
          {ch.criteria && <div className="text-white/70">⚖️ {ch.criteria}</div>}
        </div>

        {media && (
          <div className="rounded-xl bg-white/5 p-3 flex flex-col gap-2">
            <div className="text-xs uppercase tracking-wider text-white/60">Multimédia ({h.media.kind}) {h.media.playing ? '▶ a tocar' : '⏸ parado'}</div>
            <div className="flex flex-wrap gap-2">
              <button className="bo-btn sm" onClick={() => act('media', { op: h.media.playing ? 'pause' : 'play' })}>{h.media.playing ? <Pause size={14} /> : <PlayIcon size={14} />}</button>
              <button className="bo-btn sm" onClick={() => act('media', { op: 'restart' })} title="Reiniciar"><RotateCcw size={14} /></button>
              <button className="bo-btn sm" onClick={() => act('media', { op: 'seek', value: -5 })}><Rewind size={14} /> 5s</button>
              <button className="bo-btn sm" onClick={() => act('media', { op: 'seek', value: 5 })}><FastForward size={14} /> 5s</button>
              <button className="bo-btn sm" onClick={() => act('media', { op: 'mute' })}>{h.media.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
              <input type="range" min={0} max={1} step={0.05} value={h.media.volume} onChange={(e) => act('media', { op: 'volume', value: Number(e.target.value) })} className="w-24 accent-violet-500" />
            </div>
            {manualLyrics && (
              <div className="flex items-center gap-2">
                <button className="bo-btn sm" onClick={() => act('media', { op: 'line', value: -1 })}>◀ Linha</button>
                <button className="bo-btn sm primary" onClick={() => act('media', { op: 'line', value: 1 })}>Linha seguinte ▶</button>
                <span className="text-xs text-white/60">linha {h.media.lyricLine + 1}</span>
              </div>
            )}
          </div>
        )}
        {!media && manualLyrics && (
          <div className="flex items-center gap-2">
            <button className="bo-btn sm" onClick={() => act('media', { op: 'line', value: -1 })}>◀ Linha</button>
            <button className="bo-btn sm primary" onClick={() => act('media', { op: 'line', value: 1 })}>Linha seguinte ▶</button>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <div className="text-xs uppercase tracking-wider text-white/60">Respostas e validação ({Object.keys(run.answers).length}/{teams.length})</div>
          {teams.map((t, i) => {
            const a = run.answers[t.id];
            const r = run.results[t.id];
            const isCurrent = run.mode === 'turns' && run.turnsIdx === i && run.phase !== 'reveal';
            return (
              <div key={t.id} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${isCurrent ? 'ring-2 ring-violet-400' : ''}`} style={{ background: r === 'success' ? 'rgba(34,197,94,.2)' : r === 'fail' ? 'rgba(239,68,68,.15)' : 'rgba(255,255,255,.04)' }}>
                <span>{t.pawn}</span>
                <span className="flex-1 truncate font-semibold" style={{ color: t.color }}>{t.name}</span>
                {a && (
                  <span className="text-xs text-white/70 truncate max-w-28">
                    {typeof a.answer === 'number' ? `${['A', 'B', 'C', 'D', 'E', 'F'][a.answer]}` : a.answer} · {(a.at / 1000).toFixed(1)}s {a.correct ? '✔' : '✘'}
                  </span>
                )}
                <button disabled={run.phase === 'reveal'} className={`bo-btn sm ${r === 'success' ? 'ok' : ''}`} onClick={() => act('setResult', { teamId: t.id, result: r === 'success' ? null : 'success' })}><Check size={14} /></button>
                <button disabled={run.phase === 'reveal'} className={`bo-btn sm ${r === 'fail' ? 'danger' : ''}`} onClick={() => act('setResult', { teamId: t.id, result: r === 'fail' ? null : 'fail' })}><X size={14} /></button>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {run.phase !== 'reveal' && run.mode === 'turns' && run.phase === 'active' && run.turnsIdx < teams.length - 1 && (
            <button className="bo-btn" onClick={() => act('judge')}>Próxima equipa ▶</button>
          )}
          {run.phase !== 'reveal' && <button className="bo-btn primary" onClick={() => act('reveal')}><Eye size={16} /> Validar e revelar</button>}
          {run.phase === 'reveal' && <button className="bo-btn ok" onClick={() => act('next')}>Continuar ▶</button>}
        </div>
      </div>
    </Panel>
  );
}

function SpecialsPanel({ h, act }: { h: HostState; act: Act }) {
  const { surprise } = useI18n();
  const [chId, setChId] = useState('');
  const [mode, setMode] = useState('');
  const byCat = useMemo(() => {
    const m = new Map<string, HostState['availableChallenges']>();
    for (const c of h.availableChallenges) {
      if (!m.has(c.categoryKey)) m.set(c.categoryKey, []);
      m.get(c.categoryKey)!.push(c);
    }
    return m;
  }, [h.availableChallenges]);
  const blocked = !!h.challenge || h.status !== 'playing';
  return (
    <Panel title="Rondas especiais" icon={<Sparkles size={16} />}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {SURPRISES.map((s) => (
            <button key={s} className="bo-btn sm justify-center" disabled={blocked} onClick={() => act('surprise', { type: s })}>⭐ {surprise(s)}</button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <select className="bo-input" value={chId} onChange={(e) => setChId(e.target.value)}>
            <option value="">Lançar desafio específico…</option>
            {[...byCat.entries()].map(([k, list]) => (
              <optgroup key={k} label={h.project.categories.find((c) => c.key === k)?.name.pt ?? k}>
                {list.map((c) => <option key={c.id} value={c.id}>{c.title} {h.usedChallenges.includes(c.id) ? '(usado)' : ''}</option>)}
              </optgroup>
            ))}
          </select>
          <div className="flex gap-2">
            <select className="bo-input" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="">Modo do desafio</option>
              <option value="all">Todas as equipas</option>
              <option value="first">Primeira resposta certa</option>
              <option value="stage">Palco (validação manual)</option>
              <option value="turns">Por turnos</option>
            </select>
            <button className="bo-btn primary" disabled={!chId || blocked} onClick={() => act('launchChallenge', { challengeId: chId, mode: mode || undefined }).then(() => setChId(''))}>Lançar</button>
          </div>
        </div>
        {blocked && <p className="text-xs text-white/50">Disponível durante o jogo, entre desafios.</p>}
      </div>
    </Panel>
  );
}

function BoardPanel({ h, act }: { h: HostState; act: Act }) {
  const { l } = useI18n();
  const [sel, setSel] = useState<number | null>(null);
  const [w, setW] = useState(800);
  const cell = sel != null ? h.board[sel] : null;
  return (
    <Panel title="Circuito (clicar numa casa para editar)" icon={<Flag size={16} />}>
      <div ref={(el) => { if (el && Math.abs(el.clientWidth - w) > 10) setW(el.clientWidth); }} className="w-full">
        <ThemeScope theme={h.project.theme} className="rounded-xl overflow-hidden p-2">
          <Board board={h.board} categories={h.project.categories} teams={h.teams} width={w - 16} height={Math.round((w - 16) * 0.55)} activeTeamId={h.turn?.teamId}
            boardStyle={h.project.theme.boardStyle} pawnStyle={h.project.theme.pawnStyle} onCellClick={(i) => i > 0 && i < h.board.length - 1 && setSel(i)} selectedCell={sel} showLabels={w > 900} />
        </ThemeScope>
      </div>
      {cell && sel != null && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <b>Casa {sel}:</b>
          {h.project.categories.filter((c) => c.active && c.key !== 'surprise').map((c) => (
            <button key={c.key} className="bo-btn sm" style={{ background: cell.categoryKey === c.key && !cell.special ? c.color : undefined }} onClick={() => act('setCell', { index: sel, categoryKey: c.key, special: null })}>{c.icon} {l(c.name)}</button>
          ))}
          <button className="bo-btn sm" onClick={() => act('setCell', { index: sel, categoryKey: 'surprise', special: 'surprise' })}>⭐ Surpresa</button>
          <button className="bo-btn sm" onClick={() => act('setCell', { index: sel, categoryKey: null, special: 'bonus' })}>💎 Bónus</button>
          <button className="bo-btn sm" onClick={() => act('setCell', { index: sel, categoryKey: cell.categoryKey ?? 'quiz', special: 'collective' })}>👥 Coletivo</button>
          <button className="bo-btn sm" onClick={() => setSel(null)}>Fechar</button>
        </div>
      )}
    </Panel>
  );
}

function TeamsPanel({ h, act }: { h: HostState; act: Act }) {
  const { ranked, ranks } = rankTeams(h.teams, h.project.rules);
  const [open, setOpen] = useState<string | null>(null);
  const unassigned = h.participantsFull.filter((p) => !p.teamId);
  return (
    <Panel title={`Equipas (${h.teams.length})`} icon={<Users size={16} />} right={<button className="bo-btn sm" onClick={() => act('addTeam')}><Plus size={14} /> Equipa</button>}>
      <div className="flex flex-col gap-2">
        {ranked.map((t, i) => {
          const members = h.participantsFull.filter((p) => p.teamId === t.id);
          const cap = members.find((p) => p.id === t.captainId);
          return (
            <div key={t.id} className="rounded-xl bg-white/5 p-2" style={{ borderLeft: `4px solid ${t.color}` }}>
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/50 w-5">{ranks[i]}</span>
                <span className="text-lg">{t.pawn}</span>
                <button className="flex-1 text-left min-w-0" onClick={() => setOpen(open === t.id ? null : t.id)}>
                  <div className="font-semibold truncate text-sm">{t.name} {h.turn?.teamId === t.id && h.status === 'playing' ? '🎲' : ''}{t.finishedAt ? ' 🏁' : ''}</div>
                  <div className="text-[11px] text-white/55 truncate">
                    {cap ? <>👑 {cap.name} {cap.connected ? '🟢' : '🔴'}</> : t.bot || h.bots ? '🤖 sem capitão (bot)' : '⚠ sem capitão'} · {members.length || t.memberNames.length} el.
                  </div>
                </button>
                <div className="text-right text-xs">
                  <div className="font-bold text-[#facc15]">{t.points} pts</div>
                  <div className="text-white/55">casa {t.position}</div>
                </div>
              </div>
              <div className="flex items-center gap-1 mt-2 text-xs">
                <span className="text-white/50 mr-1">pts</span>
                <button className="bo-btn sm" onClick={() => act('adjust', { teamId: t.id, points: -5 })}><Minus size={12} />5</button>
                <button className="bo-btn sm" onClick={() => act('adjust', { teamId: t.id, points: 5 })}><Plus size={12} />5</button>
                <span className="text-white/50 mx-1">casas</span>
                <button className="bo-btn sm" onClick={() => act('adjust', { teamId: t.id, cells: -1 })}><Minus size={12} />1</button>
                <button className="bo-btn sm" onClick={() => act('adjust', { teamId: t.id, cells: 1 })}><Plus size={12} />1</button>
              </div>
              {open === t.id && (
                <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-2">
                  <div className="flex gap-2">
                    <input className="bo-input text-sm" defaultValue={t.name} onBlur={(e) => e.target.value !== t.name && act('updateTeam', { teamId: t.id, name: e.target.value })} />
                    <input type="color" className="w-10 h-9 rounded bg-transparent" defaultValue={t.color} onChange={(e) => act('updateTeam', { teamId: t.id, color: e.target.value })} />
                    <input className="bo-input w-14 text-center" defaultValue={t.pawn} onBlur={(e) => e.target.value && act('updateTeam', { teamId: t.id, pawn: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={t.bot} onChange={(e) => act('updateTeam', { teamId: t.id, bot: e.target.checked })} /> Equipa fictícia (bot quando o capitão não está ligado)</label>
                  {members.map((p) => (
                    <div key={p.id} className="flex items-center gap-1 text-xs">
                      <span className={p.connected ? 'text-green-400' : 'text-white/30'}>●</span>
                      <span className="flex-1 truncate">{p.id === t.captainId ? '👑 ' : ''}{p.name}</span>
                      {p.id !== t.captainId && <button className="bo-btn sm" title="Tornar capitão" onClick={() => act('setCaptain', { teamId: t.id, participantId: p.id })}><Crown size={12} /></button>}
                      <select className="bo-input py-0.5! text-xs w-28" value={t.id} onChange={(e) => act('moveParticipant', { participantId: p.id, teamId: e.target.value || null })}>
                        {h.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        <option value="">— sem equipa</option>
                      </select>
                      <button className="bo-btn sm danger" title="Remover" onClick={() => confirm(`Remover ${p.name}?`) && act('removeParticipant', { participantId: p.id })}><X size={12} /></button>
                    </div>
                  ))}
                  {!members.length && t.memberNames.length > 0 && <div className="text-[11px] text-white/50">Elementos previstos: {t.memberNames.join(', ')}</div>}
                  {h.status !== 'playing' && <button className="bo-btn sm danger self-start" onClick={() => confirm(`Remover ${t.name}?`) && act('removeTeam', { teamId: t.id })}>Remover equipa</button>}
                </div>
              )}
            </div>
          );
        })}
        {unassigned.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 p-2 text-xs">
            <div className="font-semibold mb-1">Sem equipa ({unassigned.length})</div>
            {unassigned.map((p) => (
              <div key={p.id} className="flex items-center gap-1 mb-1">
                <span className="flex-1 truncate">{p.isCaptain ? '👑 ' : ''}{p.name}</span>
                <select className="bo-input py-0.5! text-xs w-32" value="" onChange={(e) => e.target.value && act('moveParticipant', { participantId: p.id, teamId: e.target.value })}>
                  <option value="">Atribuir…</option>
                  {h.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}

function LogPanel({ h }: { h: HostState }) {
  return (
    <Panel title="Registo do jogo" icon={<Timer size={16} />}>
      <div className="max-h-56 overflow-y-auto scroll-thin flex flex-col gap-0.5 text-xs font-mono">
        {[...h.log].reverse().map((e, i) => (
          <div key={i} className={e.kind === 'success' ? 'text-green-300' : e.kind === 'fail' ? 'text-rose-300' : e.kind === 'host' ? 'text-violet-300' : e.kind === 'surprise' ? 'text-amber-300' : 'text-white/70'}>
            <span className="text-white/30">{new Date(e.at).toLocaleTimeString('pt-PT')}</span> {e.text}
          </div>
        ))}
      </div>
    </Panel>
  );
}
