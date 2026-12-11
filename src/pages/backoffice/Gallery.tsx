import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Copy, Archive, Pencil, Play, Trash2, ArchiveRestore } from 'lucide-react';
import { api } from '../../lib/api';
import { THEME_PRESETS } from '../../../shared/theme';
import { BoLayout, Field } from './Layout';
import { Modal, useToast } from '../../components/ui';

interface Card {
  id: string; name: string; client: string; date: string; location: string; cover: string; archived: boolean; isDemo: boolean; updatedAt: number; lang: string;
  teamsCount: number; participants: number; theme: { primary: string; secondary: string; bg: string; bg2: string; fontDisplay: string };
}

export default function Gallery() {
  const [list, setList] = useState<Card[] | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const toast = useToast();
  const nav = useNavigate();
  const load = () => api<Card[]>('/api/projects').then(setList);
  useEffect(() => void load(), []);

  const startSession = async (id: string) => {
    const r = await api<{ code: string }>(`/api/projects/${id}/sessions`, { body: { } });
    nav(`/host/${r.code}`);
  };
  const filtered = (list ?? []).filter((p) => p.archived === showArchived && `${p.name} ${p.client}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <BoLayout title="Projetos" actions={
      <>
        <input className="bo-input w-56" placeholder="Pesquisar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={`bo-btn ${showArchived ? 'primary' : ''}`} onClick={() => setShowArchived((v) => !v)}><Archive size={16} /> {showArchived ? 'Arquivados' : 'Ativos'}</button>
        <button className="bo-btn primary" onClick={() => setCreating(true)}><Plus size={16} /> Novo projeto</button>
      </>
    }>
      {!list ? <div className="text-white/50">A carregar…</div> : (
        <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
          {filtered.map((p) => (
            <div key={p.id} className="bo-card overflow-hidden flex flex-col group">
              <Link to={`/backoffice/projects/${p.id}`} className="relative aspect-[16/9] block overflow-hidden" style={{ background: `linear-gradient(140deg, ${p.theme.bg}, ${p.theme.bg2})` }}>
                {p.cover ? <img src={p.cover} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500" /> : (
                  <div className="absolute inset-0 flex items-center justify-center text-3xl text-center px-4" style={{ fontFamily: `'${p.theme.fontDisplay}'`, color: p.theme.primary, textShadow: `0 0 20px ${p.theme.primary}` }}>{p.client || p.name}</div>
                )}
                {p.isDemo && <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400 text-black">DEMO</span>}
                <span className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 uppercase">{p.lang}</span>
              </Link>
              <div className="p-4 flex flex-col gap-1 flex-1">
                <div className="text-xs uppercase tracking-wider text-[#22d3ee] font-bold">{p.client || '—'}</div>
                <div className="font-bold leading-tight">{p.name}</div>
                <div className="text-xs text-white/55">{[p.date, p.location].filter(Boolean).join(' · ')} · {p.teamsCount} equipas · {p.participants} pax</div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <Link className="bo-btn sm" to={`/backoffice/projects/${p.id}`}><Pencil size={14} /> Editar</Link>
                  <button className="bo-btn sm primary" onClick={() => startSession(p.id)}><Play size={14} /> Sessão</button>
                  <button className="bo-btn sm" title="Duplicar como modelo" onClick={async () => { await api(`/api/projects/${p.id}/duplicate`, { body: {} }); toast.show('Projeto duplicado'); void load(); }}><Copy size={14} /></button>
                  <button className="bo-btn sm" title={p.archived ? 'Desarquivar' : 'Arquivar'} onClick={async () => { await api(`/api/projects/${p.id}/archive`, { body: { archived: !p.archived } }); void load(); }}>{p.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}</button>
                  {p.archived && <button className="bo-btn sm danger" title="Eliminar" onClick={async () => { if (confirm(`Eliminar definitivamente "${p.name}"?`)) { await api(`/api/projects/${p.id}`, { method: 'DELETE' }); void load(); } }}><Trash2 size={14} /></button>}
                </div>
              </div>
            </div>
          ))}
          {!filtered.length && <div className="text-white/50">Sem projetos {showArchived ? 'arquivados' : ''}.</div>}
        </div>
      )}
      <NewProject open={creating} onClose={() => setCreating(false)} onCreated={(id) => nav(`/backoffice/projects/${id}`)} />
      {toast.node}
    </BoLayout>
  );
}

function NewProject({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [lang, setLang] = useState('pt');
  const [preset, setPreset] = useState('arcade');
  const [importBank, setImportBank] = useState(true);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Novo projeto">
      <form className="flex flex-col gap-3" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const p = await api<{ id: string }>('/api/projects', { body: { name, client, lang, preset, importBank } });
        setBusy(false);
        onCreated(p.id);
      }}>
        <Field label="Nome do evento"><input required className="bo-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jantar de Natal 2026" /></Field>
        <Field label="Empresa cliente"><input className="bo-input" value={client} onChange={(e) => setClient(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Idioma">
            <select className="bo-input" value={lang} onChange={(e) => setLang(e.target.value)}><option value="pt">Português</option><option value="en">English</option></select>
          </Field>
          <Field label="Identidade visual">
            <select className="bo-input" value={preset} onChange={(e) => setPreset(e.target.value)}>
              {Object.entries(THEME_PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={importBank} onChange={(e) => setImportBank(e.target.checked)} /> Importar desafios do banco global (no idioma escolhido)</label>
        <button className="bo-btn primary justify-center" disabled={busy}>Criar projeto</button>
      </form>
    </Modal>
  );
}
