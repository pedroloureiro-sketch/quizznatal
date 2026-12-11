import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Copy, Trash2, Pencil, Upload, Download, Globe, Library } from 'lucide-react';
import type { Category, Challenge, MediaItem } from '../../../shared/types';
import { api, download, uploadFile } from '../../lib/api';
import { challengesToCsv, csvToChallenges } from '../../lib/csv';
import { Modal, useToast } from '../../components/ui';
import { Field } from './Layout';

const MODES: Array<[string, string]> = [['single', 'Uma equipa'], ['all', 'Todas as equipas'], ['first', 'Primeira resposta correta'], ['stage', 'Desafio de palco'], ['turns', 'Por turnos']];
const ANSWER: Array<[string, string]> = [['options', 'Escolha múltipla'], ['text', 'Resposta escrita'], ['none', 'Validação pelo animador']];
const DIFF = ['', 'Fácil', 'Médio', 'Difícil'];

export function emptyChallenge(projectId: string | null, categoryKey = 'quiz', lang: 'pt' | 'en' = 'pt'): Partial<Challenge> {
  return {
    projectId, lang, categoryKey, title: '', description: '', instructions: '', hostNotes: '', difficulty: 2, timeLimit: 30, points: 10, bonusCells: 0, mode: 'single',
    answerType: 'options', options: ['', '', '', ''], correctIndex: 0, acceptedAnswers: [], correctAnswer: '', criteria: '', secret: '', image: '', audio: '', audioStart: 0,
    audioEnd: 0, video: '', subtitles: '', lyrics: '', tags: [],
  };
}

export function ChallengeBank({ projectId, categories, lang }: { projectId: string | null; categories: Category[]; lang?: 'pt' | 'en' }) {
  const [list, setList] = useState<Challenge[] | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [diff, setDiff] = useState('');
  const [mode, setMode] = useState('');
  const [langF, setLangF] = useState(projectId ? '' : lang ?? '');
  const [editing, setEditing] = useState<Partial<Challenge> | null>(null);
  const [importGlobal, setImportGlobal] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const scope = projectId ?? 'global';
  const load = () => api<Challenge[]>(`/api/challenges?projectId=${scope}`).then(setList);
  useEffect(() => void load(), [scope]); // eslint-disable-line react-hooks/exhaustive-deps
  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.key, c])), [categories]);
  const filtered = (list ?? [])
    .filter((c) => (!cat || c.categoryKey === cat) && (!diff || String(c.difficulty) === diff) && (!mode || c.mode === mode) && (!langF || c.lang === langF))
    .filter((c) => !q || `${c.title} ${c.description} ${c.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.categoryKey.localeCompare(b.categoryKey) || a.title.localeCompare(b.title));
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of list ?? []) m[c.categoryKey] = (m[c.categoryKey] ?? 0) + 1;
    return m;
  }, [list]);

  const onImportFile = async (f: File) => {
    const text = await f.text();
    let items: Partial<Challenge>[] = [];
    try {
      items = f.name.endsWith('.json') ? JSON.parse(text) : csvToChallenges(text);
      if (!Array.isArray(items)) items = (items as { items?: Partial<Challenge>[] }).items ?? [];
    } catch {
      return toast.show('Ficheiro inválido');
    }
    const r = await api<{ imported: number }>('/api/challenges/import', { body: { projectId: scope, items } });
    toast.show(`${r.imported} desafios importados`);
    void load();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2 items-center">
        <input className="bo-input w-60" placeholder="Pesquisar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="bo-input w-48" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categories.map((c) => <option key={c.key} value={c.key}>{c.icon} {c.name.pt} ({counts[c.key] ?? 0})</option>)}
        </select>
        <select className="bo-input w-32" value={diff} onChange={(e) => setDiff(e.target.value)}>
          <option value="">Dificuldade</option><option value="1">Fácil</option><option value="2">Médio</option><option value="3">Difícil</option>
        </select>
        <select className="bo-input w-48" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="">Tipo de participação</option>
          {MODES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="bo-input w-28" value={langF} onChange={(e) => setLangF(e.target.value)}>
          <option value="">Idioma</option><option value="pt">PT</option><option value="en">EN</option>
        </select>
        <div className="flex-1" />
        {projectId && <button className="bo-btn" onClick={() => setImportGlobal(true)}><Library size={16} /> Do banco global</button>}
        <button className="bo-btn" onClick={() => fileRef.current?.click()}><Upload size={16} /> Importar</button>
        <input ref={fileRef} type="file" accept=".json,.csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImportFile(f); e.target.value = ''; }} />
        <button className="bo-btn" onClick={() => download(`desafios-${scope}.json`, JSON.stringify(filtered, null, 2))}><Download size={16} /> JSON</button>
        <button className="bo-btn" onClick={() => download(`desafios-${scope}.csv`, challengesToCsv(filtered), 'text/csv')}><Download size={16} /> CSV</button>
        <button className="bo-btn primary" onClick={() => setEditing(emptyChallenge(projectId, cat || categories[0]?.key, (langF || lang || 'pt') as 'pt' | 'en'))}><Plus size={16} /> Novo desafio</button>
      </div>
      <div className="text-xs text-white/50">{filtered.length} de {list?.length ?? 0} desafios</div>
      <div className="bo-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-white/50 text-xs uppercase">
            <tr><th className="p-3">Desafio</th><th className="p-3">Categoria</th><th className="p-3">Participação</th><th className="p-3">Resposta</th><th className="p-3">Dif.</th><th className="p-3">Tempo</th><th className="p-3">Pts</th><th className="p-3">Média</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {filtered.map((c) => {
              const k = catMap[c.categoryKey];
              return (
                <tr key={c.id} className="border-t border-white/5 hover:bg-white/5">
                  <td className="p-3 max-w-[340px]">
                    <button className="font-semibold text-left hover:underline" onClick={() => setEditing(c)}>{c.title}</button>
                    <div className="text-xs text-white/50 truncate">{c.description}</div>
                  </td>
                  <td className="p-3 whitespace-nowrap"><span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ background: k?.color ?? '#444' }}>{k?.icon} {k?.name.pt ?? c.categoryKey}</span></td>
                  <td className="p-3 text-xs">{MODES.find((m) => m[0] === c.mode)?.[1]}</td>
                  <td className="p-3 text-xs">{ANSWER.find((m) => m[0] === c.answerType)?.[1]}</td>
                  <td className="p-3 text-xs">{DIFF[c.difficulty]}</td>
                  <td className="p-3 text-xs">{c.timeLimit}s</td>
                  <td className="p-3 text-xs">{c.points}{c.bonusCells ? ` +${c.bonusCells}c` : ''}</td>
                  <td className="p-3 text-xs">{[c.image && '🖼', c.audio && '🎵', c.video && '🎬', (c.subtitles || c.lyrics) && '🎤', c.secret && '🤫'].filter(Boolean).join(' ')}</td>
                  <td className="p-3 whitespace-nowrap text-right">
                    <button className="bo-btn sm" title="Editar" onClick={() => setEditing(c)}><Pencil size={13} /></button>{' '}
                    <button className="bo-btn sm" title="Duplicar" onClick={async () => { await api(`/api/challenges/${c.id}/duplicate`, { body: {} }); void load(); }}><Copy size={13} /></button>{' '}
                    {projectId && <><button className="bo-btn sm" title="Copiar para o banco global" onClick={async () => { await api(`/api/challenges/${c.id}/duplicate`, { body: { toGlobal: true } }); toast.show('Copiado para o banco global'); }}><Globe size={13} /></button>{' '}</>}
                    <button className="bo-btn sm danger" title="Eliminar" onClick={async () => { if (confirm(`Eliminar "${c.title}"?`)) { await api(`/api/challenges/${c.id}`, { method: 'DELETE' }); void load(); } }}><Trash2 size={13} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && <ChallengeEditor value={editing} categories={categories} projectId={projectId} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); toast.show('Desafio guardado'); }} />}
      {importGlobal && projectId && <GlobalImport projectId={projectId} categories={categories} onClose={() => setImportGlobal(false)} onDone={(n) => { setImportGlobal(false); toast.show(`${n} desafios importados`); void load(); }} />}
      {toast.node}
    </div>
  );
}

function GlobalImport({ projectId, categories, onClose, onDone }: { projectId: string; categories: Category[]; onClose: () => void; onDone: (n: number) => void }) {
  const [list, setList] = useState<Challenge[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [lang, setLang] = useState('pt');
  const [cat, setCat] = useState('');
  useEffect(() => void api<Challenge[]>('/api/challenges?projectId=global').then(setList), []);
  const shown = list.filter((c) => c.lang === lang && (!cat || c.categoryKey === cat));
  return (
    <Modal open onClose={onClose} title="Importar do banco global" wide>
      <div className="flex gap-2 mb-3">
        <select className="bo-input w-28" value={lang} onChange={(e) => setLang(e.target.value)}><option value="pt">PT</option><option value="en">EN</option></select>
        <select className="bo-input" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categories.map((c) => <option key={c.key} value={c.key}>{c.icon} {c.name.pt}</option>)}
        </select>
        <button className="bo-btn" onClick={() => setSel(new Set(shown.map((c) => c.id)))}>Selecionar todos</button>
      </div>
      <div className="max-h-[50vh] overflow-y-auto scroll-thin flex flex-col gap-1">
        {shown.map((c) => (
          <label key={c.id} className="flex items-center gap-2 text-sm px-2 py-1 rounded hover:bg-white/5">
            <input type="checkbox" checked={sel.has(c.id)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(c.id); else n.delete(c.id); setSel(n); }} />
            <span>{categories.find((k) => k.key === c.categoryKey)?.icon}</span>
            <span className="font-semibold">{c.title}</span>
            <span className="text-white/50 truncate">{c.description}</span>
          </label>
        ))}
      </div>
      <div className="flex justify-end mt-4">
        <button className="bo-btn primary" disabled={!sel.size} onClick={async () => {
          const r = await api<{ imported: number }>(`/api/projects/${projectId}/import-bank`, { body: { ids: [...sel] } });
          onDone(r.imported);
        }}>Importar {sel.size} desafios</button>
      </div>
    </Modal>
  );
}

export function MediaInput({ value, onChange, kind, projectId, accept }: { value: string; onChange: (v: string) => void; kind: MediaItem['kind']; projectId: string | null; accept: string }) {
  const [lib, setLib] = useState<MediaItem[]>([]);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void api<MediaItem[]>(`/api/media?projectId=${projectId ?? 'global'}`).then((l) => setLib(l.filter((m) => m.kind === kind)));
  }, [projectId, kind]);
  return (
    <div className="flex gap-2 items-center">
      <input className="bo-input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="URL ou carregar ficheiro" />
      {lib.length > 0 && (
        <select className="bo-input w-36" value="" onChange={(e) => e.target.value && onChange(e.target.value)}>
          <option value="">Biblioteca…</option>
          {lib.map((m) => <option key={m.id} value={m.url}>{m.name}</option>)}
        </select>
      )}
      <button type="button" className="bo-btn sm" disabled={busy} onClick={() => ref.current?.click()}><Upload size={14} /></button>
      <input ref={ref} type="file" accept={accept} hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setBusy(true);
        const m = await uploadFile(f, projectId).finally(() => setBusy(false));
        onChange(m.url);
        e.target.value = '';
      }} />
      {value && kind === 'image' && <img src={value} alt="" className="h-9 w-14 object-cover rounded" />}
      {value && kind === 'audio' && <audio src={value} controls className="h-9 w-48" />}
    </div>
  );
}

function ChallengeEditor({ value, categories, projectId, onClose, onSaved }: { value: Partial<Challenge>; categories: Category[]; projectId: string | null; onClose: () => void; onSaved: () => void }) {
  const [c, setC] = useState<Partial<Challenge>>(() => ({ ...value, options: value.options?.length ? [...value.options] : value.answerType === 'options' ? ['', '', '', ''] : [] }));
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Challenge>(k: K, v: Challenge[K]) => setC((p) => ({ ...p, [k]: v }));
  const isMusic = c.categoryKey === 'music';
  const isKaraoke = c.categoryKey === 'karaoke';
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body = { ...c, options: (c.options ?? []).filter((o) => o.trim()) };
    if (body.answerType === 'options' && body.correctIndex != null && body.options[body.correctIndex]) {
      body.correctAnswer ||= body.options[body.correctIndex];
    }
    try {
      if (c.id) await api(`/api/challenges/${c.id}`, { method: 'PUT', body });
      else await api('/api/challenges', { body });
      onSaved();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={c.id ? 'Editar desafio' : 'Novo desafio'} wide>
      <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Nome" className="md:col-span-2"><input required className="bo-input" value={c.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Categoria">
          <select className="bo-input" value={c.categoryKey} onChange={(e) => {
            const k = categories.find((x) => x.key === e.target.value);
            setC((p) => ({ ...p, categoryKey: e.target.value, mode: k?.defaultMode ?? p.mode, timeLimit: k?.defaultTime ?? p.timeLimit }));
          }}>
            {categories.map((k) => <option key={k.key} value={k.key}>{k.icon} {k.name.pt}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Dificuldade"><select className="bo-input" value={c.difficulty} onChange={(e) => set('difficulty', Number(e.target.value) as 1 | 2 | 3)}><option value={1}>Fácil</option><option value={2}>Médio</option><option value={3}>Difícil</option></select></Field>
          <Field label="Idioma"><select className="bo-input" value={c.lang} onChange={(e) => set('lang', e.target.value as 'pt' | 'en')}><option value="pt">PT</option><option value="en">EN</option></select></Field>
          <Field label="Tags"><input className="bo-input" value={(c.tags ?? []).join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} /></Field>
        </div>
        <Field label="Descrição (projeção)" className="md:col-span-2"><textarea className="bo-input" rows={2} value={c.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <Field label="Instruções para os participantes"><textarea className="bo-input" rows={2} value={c.instructions} onChange={(e) => set('instructions', e.target.value)} /></Field>
        <Field label="Instruções privadas para o animador"><textarea className="bo-input" rows={2} value={c.hostNotes} onChange={(e) => set('hostNotes', e.target.value)} /></Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Tempo (s)"><input type="number" min={5} className="bo-input" value={c.timeLimit} onChange={(e) => set('timeLimit', Number(e.target.value))} /></Field>
          <Field label="Pontos"><input type="number" min={0} className="bo-input" value={c.points} onChange={(e) => set('points', Number(e.target.value))} /></Field>
          <Field label="Casas extra"><input type="number" min={0} className="bo-input" value={c.bonusCells} onChange={(e) => set('bonusCells', Number(e.target.value))} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Participação"><select className="bo-input" value={c.mode} onChange={(e) => set('mode', e.target.value as Challenge['mode'])}>{MODES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Resposta"><select className="bo-input" value={c.answerType} onChange={(e) => set('answerType', e.target.value as Challenge['answerType'])}>{ANSWER.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        </div>

        {c.answerType === 'options' && (
          <div className="md:col-span-2 flex flex-col gap-2">
            <span className="bo-label">Respostas possíveis (marcar a correta)</span>
            {(c.options ?? []).map((o, i) => (
              <div key={i} className="flex gap-2 items-center">
                <input type="radio" name="correct" checked={c.correctIndex === i} onChange={() => set('correctIndex', i)} className="accent-green-500 w-4 h-4" />
                <span className="w-5 font-bold">{'ABCDEF'[i]}</span>
                <input className="bo-input" value={o} onChange={(e) => { const opts = [...(c.options ?? [])]; opts[i] = e.target.value; set('options', opts); }} />
                <button type="button" className="bo-btn sm" onClick={() => set('options', (c.options ?? []).filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
            {(c.options?.length ?? 0) < 6 && <button type="button" className="bo-btn sm self-start" onClick={() => set('options', [...(c.options ?? []), ''])}>+ Opção</button>}
          </div>
        )}
        {c.answerType === 'text' && (
          <>
            <Field label="Resposta correta (revelação)"><input className="bo-input" value={c.correctAnswer} onChange={(e) => set('correctAnswer', e.target.value)} /></Field>
            <Field label="Respostas aceites (separadas por |)" hint="Comparação sem acentos nem maiúsculas"><input className="bo-input" value={(c.acceptedAnswers ?? []).join(' | ')} onChange={(e) => set('acceptedAnswers', e.target.value.split('|').map((x) => x.trim()).filter(Boolean))} /></Field>
          </>
        )}
        {c.answerType === 'none' && <Field label="Resposta / solução (revelação, opcional)"><input className="bo-input" value={c.correctAnswer} onChange={(e) => set('correctAnswer', e.target.value)} /></Field>}
        <Field label="Critérios de avaliação"><input className="bo-input" value={c.criteria} onChange={(e) => set('criteria', e.target.value)} /></Field>
        <Field label="Palavra secreta (mímica)" hint="Só aparece no telemóvel do capitão que representa"><input className="bo-input" value={c.secret} onChange={(e) => set('secret', e.target.value)} /></Field>

        <div className="md:col-span-2 border-t border-white/10 pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Imagem"><MediaInput value={c.image ?? ''} onChange={(v) => set('image', v)} kind="image" projectId={projectId} accept="image/*" /></Field>
          <Field label="Áudio (MP3, WAV, M4A)"><MediaInput value={c.audio ?? ''} onChange={(v) => set('audio', v)} kind="audio" projectId={projectId} accept="audio/*,.m4a" /></Field>
          {(isMusic || c.audio) && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Início do excerto (s)"><input type="number" min={0} step={0.5} className="bo-input" value={c.audioStart} onChange={(e) => set('audioStart', Number(e.target.value))} /></Field>
              <Field label="Fim do excerto (s, 0 = fim)"><input type="number" min={0} step={0.5} className="bo-input" value={c.audioEnd} onChange={(e) => set('audioEnd', Number(e.target.value))} /></Field>
            </div>
          )}
          <Field label="Vídeo (MP4 — ex.: karaoke)"><MediaInput value={c.video ?? ''} onChange={(v) => set('video', v)} kind="video" projectId={projectId} accept="video/*" /></Field>
          {(isKaraoke || c.subtitles || c.lyrics) && (
            <>
              <Field label="Legendas sincronizadas (SRT/WebVTT)"><MediaInput value={c.subtitles ?? ''} onChange={(v) => set('subtitles', v)} kind="subtitle" projectId={projectId} accept=".srt,.vtt" /></Field>
              <Field label="Letra (uma linha por verso — sincronização manual)" className="md:col-span-2"><textarea className="bo-input font-mono text-sm" rows={4} value={c.lyrics} onChange={(e) => set('lyrics', e.target.value)} /></Field>
            </>
          )}
          {!isKaraoke && !c.lyrics && <button type="button" className="bo-btn sm self-end" onClick={() => set('lyrics', ' ')}>+ Letra / legendas</button>}
        </div>
        <div className="md:col-span-2 flex justify-end gap-2">
          <button type="button" className="bo-btn" onClick={onClose}>Cancelar</button>
          <button className="bo-btn primary" disabled={busy}>Guardar desafio</button>
        </div>
      </form>
    </Modal>
  );
}
