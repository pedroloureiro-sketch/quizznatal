import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Save, Play, Copy, Trash2, Upload, Plus, MonitorPlay, Gamepad2, QrCode, RefreshCw, Shuffle } from 'lucide-react';
import type { Category, MediaItem, Project, Rules, TeamTemplate, SurpriseType } from '../../../shared/types';
import { generateBoard, resizeBoard } from '../../../shared/board';
import { TEAM_COLORS, TEAM_NAMES, TEAM_PAWNS } from '../../../shared/theme';
import { api, joinBaseUrl, uploadFile } from '../../lib/api';
import { LangScope } from '../../lib/i18n';
import { ThemeScope } from '../../lib/theme';
import { Board } from '../../components/Board';
import { Modal, QR, useToast } from '../../components/ui';
import { BoLayout, Field } from './Layout';
import { ChallengeBank, MediaInput } from './ChallengeBank';
import { ThemeEditor } from './ThemeEditor';

const TABS = [
  ['general', 'Geral'], ['teams', 'Equipas'], ['board', 'Circuito'], ['categories', 'Categorias'], ['challenges', 'Desafios'], ['rules', 'Regras e vitória'],
  ['design', 'Design system'], ['media', 'Multimédia'], ['sessions', 'Sessões'],
] as const;

const rid = () => Math.random().toString(36).slice(2, 8);

export default function ProjectEditor() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'general';
  const [p, setP] = useState<Project | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const nav = useNavigate();
  useEffect(() => void api<Project>(`/api/projects/${id}`).then(setP), [id]);
  const update = (patch: Partial<Project>) => {
    setP((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  };
  const save = async () => {
    if (!p) return;
    setSaving(true);
    try {
      const r = await api<Project>(`/api/projects/${p.id}`, { method: 'PUT', body: p });
      setP(r);
      setDirty(false);
      toast.show('Projeto guardado ✓');
    } catch (e) {
      toast.show(`Erro: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  if (!p) return <BoLayout title="…"><div className="text-white/50">A carregar…</div></BoLayout>;

  const newSession = async () => {
    if (dirty) await save();
    const r = await api<{ code: string }>(`/api/projects/${p.id}/sessions`, { body: {} });
    nav(`/host/${r.code}`);
  };

  return (
    <BoLayout
      title={<span><Link to="/backoffice" className="text-white/50 hover:text-white">Projetos</Link> / {p.client ? `${p.client} — ` : ''}{p.name}</span>}
      actions={
        <>
          {dirty && <span className="text-xs text-amber-300">Alterações por guardar</span>}
          <button className="bo-btn" onClick={async () => { const c = await api<Project>(`/api/projects/${p.id}/duplicate`, { body: {} }); nav(`/backoffice/projects/${c.id}`); }}><Copy size={16} /> Duplicar</button>
          <button className="bo-btn" onClick={newSession}><Play size={16} /> Nova sessão</button>
          <button className="bo-btn primary" onClick={save} disabled={saving || !dirty}><Save size={16} /> {saving ? 'A guardar…' : 'Guardar'}</button>
        </>
      }
    >
      <div className="flex flex-wrap gap-1 mb-6 border-b border-white/10">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setParams({ tab: k })} className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px ${tab === k ? 'border-violet-400 text-white' : 'border-transparent text-white/55 hover:text-white'}`}>{label}</button>
        ))}
      </div>
      {tab === 'general' && <General p={p} update={update} />}
      {tab === 'teams' && <TeamsTab p={p} update={update} />}
      {tab === 'board' && <BoardTab p={p} update={update} />}
      {tab === 'categories' && <CategoriesTab p={p} update={update} />}
      {tab === 'challenges' && <ChallengeBank projectId={p.id} categories={p.categories} lang={p.lang} />}
      {tab === 'rules' && <RulesTab p={p} update={update} />}
      {tab === 'design' && <ThemeEditor project={p} onChange={(theme) => update({ theme })} />}
      {tab === 'media' && <MediaTab projectId={p.id} />}
      {tab === 'sessions' && <SessionsTab p={p} onNew={newSession} />}
      {toast.node}
    </BoLayout>
  );
}

type Upd = (patch: Partial<Project>) => void;

function General({ p, update }: { p: Project; update: Upd }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl">
      <div className="bo-card p-5 flex flex-col gap-4">
        <Field label="Nome do evento"><input className="bo-input" value={p.name} onChange={(e) => update({ name: e.target.value })} /></Field>
        <Field label="Empresa cliente"><input className="bo-input" value={p.client} onChange={(e) => update({ client: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data"><input type="date" className="bo-input" value={p.date} onChange={(e) => update({ date: e.target.value })} /></Field>
          <Field label="Localização"><input className="bo-input" value={p.location} onChange={(e) => update({ location: e.target.value })} /></Field>
        </div>
        <Field label="Idioma da projeção e da app" hint="Os capitães podem mudar o idioma da interface no telemóvel.">
          <select className="bo-input" value={p.lang} onChange={(e) => update({ lang: e.target.value as 'pt' | 'en' })}><option value="pt">Português (Portugal)</option><option value="en">English</option></select>
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Participantes"><input type="number" min={2} className="bo-input" value={p.participants} onChange={(e) => update({ participants: Number(e.target.value) })} /></Field>
          <Field label="N.º de equipas"><input type="number" min={1} max={40} className="bo-input" value={p.teamsCount} onChange={(e) => update({ teamsCount: Number(e.target.value) })} /></Field>
          <Field label="Pessoas por equipa"><input type="number" min={1} className="bo-input" value={p.teamSize} onChange={(e) => update({ teamSize: Number(e.target.value) })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duração máxima (min)"><input type="number" min={5} className="bo-input" value={p.durationMin} onChange={(e) => update({ durationMin: Number(e.target.value) })} /></Field>
          <Field label="N.º de casas do circuito"><input type="number" min={6} max={80} className="bo-input" value={p.cellsCount} onChange={(e) => update({ cellsCount: Number(e.target.value), board: resizeBoard(p.board, Number(e.target.value), p.categories) })} /></Field>
        </div>
      </div>
      <div className="bo-card p-5 flex flex-col gap-4">
        <Field label="Imagem de capa"><MediaInput value={p.cover} onChange={(v) => update({ cover: v })} kind="image" projectId={p.id} accept="image/*" /></Field>
        {p.cover && <img src={p.cover} alt="" className="rounded-xl aspect-video object-cover" />}
        <Field label="Logótipo da empresa"><MediaInput value={p.theme.logo} onChange={(v) => update({ theme: { ...p.theme, logo: v } })} kind="image" projectId={p.id} accept="image/*" /></Field>
        <p className="text-xs text-white/50">Cores, tipografia, fundo e restantes elementos visuais estão no separador <b>Design system</b>.</p>
      </div>
    </div>
  );
}

function TeamsTab({ p, update }: { p: Project; update: Upd }) {
  const setTeam = (i: number, patch: Partial<TeamTemplate>) => update({ teams: p.teams.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const generate = () =>
    update({
      teams: Array.from({ length: p.teamsCount }, (_, i) => p.teams[i] ?? { id: rid(), name: TEAM_NAMES[i % TEAM_NAMES.length], color: TEAM_COLORS[i % TEAM_COLORS.length], pawn: TEAM_PAWNS[i % TEAM_PAWNS.length], captainName: '', members: [] }),
    });
  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      <div className="bo-card p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Formação das equipas">
          <select className="bo-input" value={p.teamMode} onChange={(e) => update({ teamMode: e.target.value as Project['teamMode'] })}>
            <option value="random">Formação aleatória automática (equilibrada)</option>
            <option value="predefined">Equipas previamente definidas no backoffice</option>
            <option value="captain">Inscrição direta do capitão e da equipa</option>
          </select>
        </Field>
        <Field label="Ordem de jogo">
          <select className="bo-input" value={p.orderMode} onChange={(e) => update({ orderMode: e.target.value as Project['orderMode'] })}>
            <option value="random">Sorteio aleatório animado</option>
            <option value="manual">Ordenação manual pelo animador</option>
            <option value="quiz">Quiz inicial de qualificação</option>
          </select>
        </Field>
        <p className="text-xs text-white/55 md:col-span-2">
          {p.teamMode === 'random' && `Os participantes inscrevem-se pelo QR Code e o animador forma ${p.teamsCount} equipas equilibradas. Quem se indicar como capitão é distribuído primeiro.`}
          {p.teamMode === 'predefined' && 'As equipas abaixo são criadas em cada sessão. No QR Code, cada participante escolhe a sua equipa; o primeiro a assinalar-se como capitão fica capitão.'}
          {p.teamMode === 'captain' && 'Cada capitão cria a sua equipa no telemóvel; os restantes elementos juntam-se depois. Não é necessário configurar equipas aqui.'}
        </p>
      </div>
      <div className="bo-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <h3 className="font-bold flex-1">Equipas pré-definidas ({p.teams.length})</h3>
          <button className="bo-btn" onClick={generate}><Shuffle size={16} /> Gerar {p.teamsCount} equipas</button>
          <button className="bo-btn" onClick={() => update({ teams: [...p.teams, { id: rid(), name: `Equipa ${p.teams.length + 1}`, color: TEAM_COLORS[p.teams.length % 16], pawn: TEAM_PAWNS[p.teams.length % 16], captainName: '', members: [] }] })}><Plus size={16} /> Equipa</button>
        </div>
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
          {p.teams.map((t, i) => (
            <div key={t.id} className="rounded-xl bg-white/5 p-3 flex flex-col gap-2" style={{ borderLeft: `5px solid ${t.color}` }}>
              <div className="flex gap-2">
                <input className="bo-input w-14 text-center text-lg" value={t.pawn} onChange={(e) => setTeam(i, { pawn: e.target.value })} title="Peão (emoji)" />
                <input className="bo-input" value={t.name} onChange={(e) => setTeam(i, { name: e.target.value })} />
                <input type="color" className="w-10 h-10 rounded bg-transparent" value={t.color} onChange={(e) => setTeam(i, { color: e.target.value })} />
                <button className="bo-btn sm danger" onClick={() => update({ teams: p.teams.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
              </div>
              <input className="bo-input text-sm" placeholder="Nome do capitão (opcional)" value={t.captainName} onChange={(e) => setTeam(i, { captainName: e.target.value })} />
              <textarea className="bo-input text-sm" rows={2} placeholder="Elementos (um por linha)" value={t.members.join('\n')} onChange={(e) => setTeam(i, { members: e.target.value.split('\n') })} />
            </div>
          ))}
        </div>
        {!p.teams.length && <p className="text-white/50 text-sm">Sem equipas pré-definidas. No modo aleatório são criadas equipas com nomes automáticos.</p>}
      </div>
    </div>
  );
}

function BoardTab({ p, update }: { p: Project; update: Upd }) {
  const [sel, setSel] = useState<number | null>(null);
  const [surprises, setSurprises] = useState(p.board.filter((c) => c.special === 'surprise').length);
  const [bonus, setBonus] = useState(p.board.filter((c) => c.special === 'bonus').length);
  const [w, setW] = useState(900);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cell = sel != null ? p.board[sel] : null;
  const setCell = (patch: Partial<Project['board'][number]>) => update({ board: p.board.map((c, i) => (i === sel ? { ...c, ...patch } : c)) });
  return (
    <div className="flex flex-col gap-4">
      <div className="bo-card p-4 flex flex-wrap items-end gap-3">
        <Field label="N.º de casas"><input type="number" min={6} max={80} className="bo-input w-28" value={p.cellsCount} onChange={(e) => update({ cellsCount: Number(e.target.value), board: resizeBoard(p.board, Number(e.target.value), p.categories) })} /></Field>
        <Field label="Casas surpresa"><input type="number" min={0} max={10} className="bo-input w-28" value={surprises} onChange={(e) => setSurprises(Number(e.target.value))} /></Field>
        <Field label="Casas bónus"><input type="number" min={0} max={10} className="bo-input w-28" value={bonus} onChange={(e) => setBonus(Number(e.target.value))} /></Field>
        <button className="bo-btn" onClick={() => update({ board: generateBoard(p.cellsCount, p.categories, surprises, bonus) })}><RefreshCw size={16} /> Gerar distribuição equilibrada</button>
        <span className="text-xs text-white/50">Clique numa casa para atribuir manualmente uma categoria ou casa especial.</span>
      </div>
      <div ref={wrap} className="bo-card p-2 overflow-hidden">
        <LangScope lang={p.lang}>
          <ThemeScope theme={p.theme} className="rounded-xl p-3">
            <Board board={p.board} categories={p.categories} teams={[]} width={w - 40} height={Math.round((w - 40) * 0.56)} boardStyle={p.theme.boardStyle} onCellClick={(i) => setSel(i)} selectedCell={sel} animate={false} />
          </ThemeScope>
        </LangScope>
      </div>
      {cell && sel != null && (
        <div className="bo-card p-4 flex flex-wrap items-center gap-2 sticky bottom-4">
          <b className="mr-2">Casa {sel}{sel === 0 ? ' (partida)' : sel === p.board.length - 1 ? ' (meta)' : ''}</b>
          {sel > 0 && sel < p.board.length - 1 ? (
            <>
              {p.categories.filter((c) => c.active && c.key !== 'surprise').map((c) => (
                <button key={c.key} className="bo-btn sm" style={{ background: cell.categoryKey === c.key && !cell.special ? c.color : undefined }} onClick={() => setCell({ categoryKey: c.key, special: null })}>{c.icon} {c.name.pt}</button>
              ))}
              <button className="bo-btn sm" style={{ background: cell.special === 'surprise' ? '#b88600' : undefined }} onClick={() => setCell({ categoryKey: 'surprise', special: 'surprise' })}>⭐ Surpresa</button>
              <button className="bo-btn sm" style={{ background: cell.special === 'bonus' ? '#0e7490' : undefined }} onClick={() => setCell({ categoryKey: null, special: 'bonus' })}>💎 Bónus</button>
              <button className="bo-btn sm" style={{ background: cell.special === 'collective' ? '#5b21b6' : undefined }} onClick={() => setCell({ categoryKey: cell.categoryKey && cell.categoryKey !== 'surprise' ? cell.categoryKey : 'quiz', special: 'collective' })}>👥 Desafio coletivo</button>
            </>
          ) : <span className="text-sm text-white/60">A partida e a meta são fixas. Na meta é sorteado um desafio final.</span>}
          <button className="bo-btn sm ml-auto" onClick={() => setSel(null)}>Fechar</button>
        </div>
      )}
    </div>
  );
}

function CategoriesTab({ p, update }: { p: Project; update: Upd }) {
  const set = (i: number, patch: Partial<Category>) => update({ categories: p.categories.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  return (
    <div className="flex flex-col gap-3 max-w-6xl">
      <div className="flex justify-end">
        <button className="bo-btn primary" onClick={() => update({ categories: [...p.categories, { key: `cat_${rid()}`, name: { pt: 'Nova categoria', en: 'New category' }, description: { pt: '', en: '' }, color: '#64748b', icon: '🎲', defaultMode: 'stage', defaultTime: 60, active: true }] })}><Plus size={16} /> Nova categoria</button>
      </div>
      {p.categories.map((c, i) => (
        <div key={c.key} className="bo-card p-4 grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_auto] gap-3 items-start" style={{ borderLeft: `6px solid ${c.color}`, opacity: c.active ? 1 : 0.55 }}>
          <div className="flex flex-col gap-2 items-center">
            <input className="bo-input w-16 text-center text-2xl" value={c.icon} onChange={(e) => set(i, { icon: e.target.value })} />
            <input type="color" className="w-16 h-9 rounded bg-transparent" value={c.color} onChange={(e) => set(i, { color: e.target.value })} />
          </div>
          <div className="flex flex-col gap-2">
            <input className="bo-input font-semibold" value={c.name.pt} onChange={(e) => set(i, { name: { ...c.name, pt: e.target.value } })} placeholder="Nome (PT)" />
            <input className="bo-input text-sm" value={c.description.pt} onChange={(e) => set(i, { description: { ...c.description, pt: e.target.value } })} placeholder="Dinâmica (PT)" />
          </div>
          <div className="flex flex-col gap-2">
            <input className="bo-input font-semibold" value={c.name.en} onChange={(e) => set(i, { name: { ...c.name, en: e.target.value } })} placeholder="Name (EN)" />
            <input className="bo-input text-sm" value={c.description.en} onChange={(e) => set(i, { description: { ...c.description, en: e.target.value } })} placeholder="Description (EN)" />
          </div>
          <div className="flex flex-col gap-2 w-56">
            <select className="bo-input text-sm" value={c.defaultMode} onChange={(e) => set(i, { defaultMode: e.target.value as Category['defaultMode'] })}>
              <option value="single">Uma equipa</option><option value="all">Todas as equipas</option><option value="first">Primeira resposta certa</option><option value="stage">Palco</option><option value="turns">Por turnos</option>
            </select>
            <div className="flex items-center gap-2">
              <input type="number" className="bo-input text-sm w-20" value={c.defaultTime} onChange={(e) => set(i, { defaultTime: Number(e.target.value) })} /><span className="text-xs text-white/50">s</span>
              <label className="flex items-center gap-1 text-xs ml-auto"><input type="checkbox" checked={c.active} onChange={(e) => set(i, { active: e.target.checked })} /> Ativa</label>
              {!['quiz', 'music', 'karaoke', 'figures', 'mime', 'dexterity', 'creativity', 'surprise'].includes(c.key) && (
                <button className="bo-btn sm danger" onClick={() => update({ categories: p.categories.filter((_, j) => j !== i) })}><Trash2 size={12} /></button>
              )}
            </div>
            <MediaInput value={c.image ?? ''} onChange={(v) => set(i, { image: v })} kind="image" projectId={p.id} accept="image/*" />
          </div>
        </div>
      ))}
      <p className="text-xs text-white/50">Depois de ativar/desativar categorias, regenere o circuito no separador Circuito para redistribuir as casas.</p>
    </div>
  );
}

const SURPRISE_OPTS: Array<[SurpriseType, string]> = [['flash_quiz', 'Quiz relâmpago'], ['music', 'Adivinha a música'], ['mime', 'Mímica coletiva'], ['figures', 'Figuras humanas'], ['duel', 'Duelo entre equipas'], ['bonus', 'Bónus de pontos']];

function RulesTab({ p, update }: { p: Project; update: Upd }) {
  const r = p.rules;
  const set = (patch: Partial<Rules>) => update({ rules: { ...r, ...patch } });
  const tb = r.tiebreakers;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl">
      <div className="bo-card p-5 flex flex-col gap-4">
        <h3 className="font-bold">Condições de vitória</h3>
        <Field label="Fim do jogo">
          <select className="bo-input" value={r.endCondition} onChange={(e) => set({ endCondition: e.target.value as Rules['endCondition'] })}>
            <option value="first_finish">Vitória da primeira equipa a chegar à meta</option>
            <option value="all_finish">Jogo até todas as equipas chegarem</option>
            <option value="time">Jogo com duração máxima ({p.durationMin} min)</option>
          </select>
        </Field>
        <Field label="Classificação" hint={`A duração máxima de ${p.durationMin} min aplica-se sempre: ao esgotar, o jogo termina no fim do turno.`}>
          <select className="bo-input" value={r.ranking} onChange={(e) => set({ ranking: e.target.value as Rules['ranking'] })}>
            <option value="position_points">Chegada à meta, depois posição e pontos</option>
            <option value="position">Vitória pela posição mais avançada</option>
            <option value="points">Vitória pela maior pontuação</option>
          </select>
        </Field>
        <div>
          <span className="bo-label">Critérios de desempate (por ordem)</span>
          {(['points', 'position', 'answer_time', 'finish_order'] as const).map((k) => (
            <label key={k} className="flex items-center gap-2 text-sm py-0.5">
              <input type="checkbox" checked={tb.includes(k)} onChange={(e) => set({ tiebreakers: e.target.checked ? [...tb, k] : tb.filter((x) => x !== k) })} />
              {{ points: 'Mais pontos', position: 'Posição mais avançada', answer_time: 'Menor tempo médio de resposta', finish_order: 'Ordem de chegada à meta' }[k]}
              {tb.includes(k) && <span className="text-xs text-white/40">#{tb.indexOf(k) + 1}</span>}
            </label>
          ))}
          <label className="flex items-center gap-2 text-sm py-0.5 mt-1"><input type="checkbox" checked={r.tiebreakChallenge} onChange={(e) => set({ tiebreakChallenge: e.target.checked })} /> Permitir desafio de desempate no final</label>
        </div>
      </div>
      <div className="bo-card p-5 flex flex-col gap-4">
        <h3 className="font-bold">Regras de movimento e pontuação</h3>
        <Field label="Regra do dado">
          <select className="bo-input" value={r.moveRule} onChange={(e) => set({ moveRule: e.target.value as Rules['moveRule'] })}>
            <option value="conquer">Conquista as casas se cumprir; se falhar regressa à posição anterior</option>
            <option value="always">Avança sempre; o desafio só dá pontos</option>
            <option value="penalty">Se falhar recua para trás da posição anterior (−1 casa)</option>
          </select>
        </Field>
        <Field label="Recompensa das outras equipas (modos coletivos)">
          <select className="bo-input" value={r.othersReward} onChange={(e) => set({ othersReward: e.target.value as Rules['othersReward'] })}>
            <option value="points">Pontos</option><option value="cells">Avançam casas</option><option value="both">Pontos e casas</option>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Casas para outras equipas"><input type="number" min={0} className="bo-input" value={r.othersCells} onChange={(e) => set({ othersCells: Number(e.target.value) })} /></Field>
          <Field label="Penalização por falha (pts)"><input type="number" min={0} className="bo-input" value={r.failPenaltyPoints} onChange={(e) => set({ failPenaltyPoints: Number(e.target.value) })} /></Field>
          <Field label="Casa bónus: pontos"><input type="number" min={0} className="bo-input" value={r.bonusCellPoints} onChange={(e) => set({ bonusCellPoints: Number(e.target.value) })} /></Field>
          <Field label="Casa bónus: casas extra"><input type="number" min={0} className="bo-input" value={r.bonusCellCells} onChange={(e) => set({ bonusCellCells: Number(e.target.value) })} /></Field>
          <Field label="Pontos das rondas surpresa"><input type="number" min={0} className="bo-input" value={r.surprisePoints} onChange={(e) => set({ surprisePoints: Number(e.target.value) })} /></Field>
          <Field label="Contagem antes do desafio (s)"><input type="number" min={0} max={10} className="bo-input" value={r.introSeconds} onChange={(e) => set({ introSeconds: Number(e.target.value) })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.firstCorrectEndsEarly} onChange={(e) => set({ firstCorrectEndsEarly: e.target.checked })} /> «Primeira resposta correta» termina logo a ronda</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.autoReveal} onChange={(e) => set({ autoReveal: e.target.checked })} /> Revelar automaticamente respostas de escolha múltipla</label>
        <div>
          <span className="bo-label">Tipos de ronda nas casas surpresa</span>
          <div className="grid grid-cols-2 gap-1">
            {SURPRISE_OPTS.map(([k, v]) => (
              <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.surpriseTypes.includes(k)} onChange={(e) => set({ surpriseTypes: e.target.checked ? [...r.surpriseTypes, k] : r.surpriseTypes.filter((x) => x !== k) })} /> {v}</label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MediaTab({ projectId }: { projectId: string }) {
  const [list, setList] = useState<MediaItem[]>([]);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const load = () => api<MediaItem[]>(`/api/media?projectId=${projectId}`).then(setList);
  useEffect(() => void load(), [projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button className="bo-btn primary" disabled={busy} onClick={() => ref.current?.click()}><Upload size={16} /> {busy ? 'A carregar…' : 'Carregar ficheiros'}</button>
        <span className="text-xs text-white/50">Imagens, MP3/WAV/M4A, MP4, legendas SRT/WebVTT (SRT é convertido automaticamente). Máx. 300 MB por ficheiro.</span>
        <input ref={ref} type="file" multiple hidden accept="image/*,audio/*,video/*,.srt,.vtt,.m4a" onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          setBusy(true);
          for (const f of files) await uploadFile(f, projectId).catch(() => toast.show(`Falhou: ${f.name}`));
          setBusy(false);
          e.target.value = '';
          void load();
        }} />
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        {list.map((m) => (
          <div key={m.id} className="bo-card overflow-hidden flex flex-col">
            <div className="aspect-video bg-black/40 flex items-center justify-center">
              {m.kind === 'image' ? <img src={m.url} alt="" className="w-full h-full object-cover" /> : m.kind === 'video' ? <video src={m.url} className="w-full h-full object-cover" muted /> : m.kind === 'audio' ? <audio src={m.url} controls className="w-[90%]" /> : <span className="text-4xl">📄</span>}
            </div>
            <div className="p-2 text-xs flex items-center gap-1">
              <span className="flex-1 truncate" title={m.name}>{m.name}</span>
              <span className="text-white/40">{(m.size / 1024 / 1024).toFixed(1)}MB</span>
              <button className="bo-btn sm" title="Copiar URL" onClick={() => { void navigator.clipboard?.writeText(m.url); toast.show('URL copiado'); }}><Copy size={12} /></button>
              <button className="bo-btn sm danger" onClick={async () => { if (confirm(`Eliminar ${m.name}?`)) { await api(`/api/media/${m.id}`, { method: 'DELETE' }); void load(); } }}><Trash2 size={12} /></button>
            </div>
          </div>
        ))}
        {!list.length && <div className="text-white/50 text-sm">Sem ficheiros. Os ficheiros carregados ficam disponíveis nos desafios e no design system.</div>}
      </div>
      {toast.node}
    </div>
  );
}

interface SessionRow { id: string; code: string; name: string; status: string; createdAt: number; participants: number; teams: number; live: boolean }
function SessionsTab({ p, onNew }: { p: Project; onNew: () => void }) {
  const [list, setList] = useState<SessionRow[]>([]);
  const [qr, setQr] = useState<string | null>(null);
  const [base, setBase] = useState('');
  const load = () => api<SessionRow[]>(`/api/projects/${p.id}/sessions`).then(setList);
  useEffect(() => {
    void load();
    void joinBaseUrl().then(setBase);
  }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex flex-col gap-4 max-w-5xl">
      <div className="flex"><button className="bo-btn primary" onClick={onNew}><Plus size={16} /> Nova sessão de jogo</button></div>
      <div className="bo-card divide-y divide-white/5">
        {list.map((s) => (
          <div key={s.id} className="p-4 flex flex-wrap items-center gap-3">
            <div className="font-mono text-xl text-[#facc15] tracking-widest w-24">{s.code}</div>
            <div className="flex-1 min-w-48">
              <div className="font-semibold">{s.name}</div>
              <div className="text-xs text-white/50">{new Date(s.createdAt).toLocaleString('pt-PT')} · {{ lobby: 'Inscrições', draw: 'Sorteio', playing: 'Em jogo', finished: 'Terminada' }[s.status]} · {s.participants} participantes · {s.teams} equipas</div>
            </div>
            <Link className="bo-btn sm primary" to={`/host/${s.code}`}><Gamepad2 size={14} /> Animador</Link>
            <a className="bo-btn sm" href={`/screen/${s.code}`} target="_blank" rel="noreferrer"><MonitorPlay size={14} /> Projeção</a>
            <button className="bo-btn sm" onClick={() => setQr(s.code)}><QrCode size={14} /> Inscrição</button>
            <button className="bo-btn sm danger" onClick={async () => { if (confirm('Eliminar esta sessão?')) { await api(`/api/sessions/${s.id}`, { method: 'DELETE' }); void load(); } }}><Trash2 size={14} /></button>
          </div>
        ))}
        {!list.length && <div className="p-4 text-white/50 text-sm">Ainda não há sessões. Cada sessão tem o seu código, QR Code e estado isolado.</div>}
      </div>
      <Modal open={!!qr} onClose={() => setQr(null)} title={`Inscrição — ${qr}`}>
        {qr && (
          <div className="flex flex-col items-center gap-3">
            <QR text={`${base}/play/${qr}`} size={280} />
            <a href={`/play/${qr}`} target="_blank" rel="noreferrer" className="underline">{base}/play/{qr}</a>
          </div>
        )}
      </Modal>
    </div>
  );
}
