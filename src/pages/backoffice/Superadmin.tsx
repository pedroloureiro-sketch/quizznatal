import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, KeyRound, Trash2 } from 'lucide-react';
import type { Role, User } from '../../../shared/types';
import { api } from '../../lib/api';
import { Modal, useToast } from '../../components/ui';
import { BoLayout, Field, useUser } from './Layout';

interface Stats { users: number; projects: number; challenges: number; media: number; sessions: number; driver: string; liveSessions: Array<{ code: string; name: string; status: string; participants: number; teams: number }> }
const ROLES: Array<[Role, string]> = [['superadmin', 'Superadmin'], ['admin', 'Administrador (backoffice)'], ['animator', 'Animador']];

export default function Superadmin() {
  const me = useUser();
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [form, setForm] = useState<{ name: string; email: string; role: Role; password: string } | null>(null);
  const toast = useToast();
  const load = () => {
    void api<User[]>('/api/users').then(setUsers);
    void api<Stats>('/api/stats').then(setStats);
  };
  useEffect(load, []);
  if (me && me.role !== 'superadmin') return <BoLayout title="Superadmin"><p>Sem permissão.</p></BoLayout>;
  const upd = async (id: string, body: Record<string, unknown>) => {
    try {
      await api(`/api/users/${id}`, { method: 'PUT', body });
      load();
    } catch (e) {
      toast.show((e as Error).message);
    }
  };
  return (
    <BoLayout title="Superadmin — Plataforma" actions={<button className="bo-btn primary" onClick={() => setForm({ name: '', email: '', role: 'animator', password: '' })}><Plus size={16} /> Novo utilizador</button>}>
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          {[['Utilizadores', stats.users], ['Projetos', stats.projects], ['Desafios', stats.challenges], ['Ficheiros', stats.media], ['Sessões', stats.sessions]].map(([k, v]) => (
            <div key={k as string} className="bo-card p-4"><div className="text-3xl font-black text-[#a78bfa]">{v}</div><div className="text-xs uppercase tracking-wider text-white/50">{k}</div></div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6">
        <div className="bo-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-white/50"><tr><th className="p-3">Nome</th><th className="p-3">E-mail</th><th className="p-3">Perfil</th><th className="p-3">Estado</th><th className="p-3" /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-white/5">
                  <td className="p-3 font-semibold">{u.name}</td>
                  <td className="p-3 text-white/70">{u.email}</td>
                  <td className="p-3"><select className="bo-input py-1!" value={u.role} disabled={u.id === me?.id} onChange={(e) => upd(u.id, { role: e.target.value })}>{ROLES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                  <td className="p-3"><label className="flex items-center gap-2"><input type="checkbox" checked={u.active} disabled={u.id === me?.id} onChange={(e) => upd(u.id, { active: e.target.checked })} /> {u.active ? 'Ativo' : 'Inativo'}</label></td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <button className="bo-btn sm" onClick={() => { const pw = prompt(`Nova palavra-passe para ${u.email}:`); if (pw) void upd(u.id, { password: pw }).then(() => toast.show('Palavra-passe alterada')); }}><KeyRound size={13} /></button>{' '}
                    {u.id !== me?.id && <button className="bo-btn sm danger" onClick={async () => { if (confirm(`Eliminar ${u.email}?`)) { await api(`/api/users/${u.id}`, { method: 'DELETE' }); load(); } }}><Trash2 size={13} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bo-card p-4">
          <h3 className="font-bold mb-3">Sessões em curso ({stats?.liveSessions.length ?? 0})</h3>
          {stats?.liveSessions.map((s) => (
            <Link key={s.code} to={`/host/${s.code}`} className="flex items-center gap-2 py-2 border-b border-white/5 text-sm hover:text-white">
              <span className="font-mono text-[#facc15]">{s.code}</span><span className="flex-1 truncate">{s.name}</span><span className="text-white/50">{s.status} · {s.participants}p</span>
            </Link>
          ))}
          <p className="text-xs text-white/40 mt-3">Base de dados: {stats?.driver}</p>
          <div className="text-xs text-white/50 mt-4 leading-relaxed">
            <b>Perfis</b><br />Superadmin — utilizadores e plataforma.<br />Administrador — cria e personaliza projetos, desafios e multimédia.<br />Animador — conduz sessões ao vivo.<br />Capitão — joga pelo telemóvel (sem conta).<br />Espectador — vê a projeção (sem conta).
          </div>
        </div>
      </div>
      <Modal open={!!form} onClose={() => setForm(null)} title="Novo utilizador">
        {form && (
          <form className="flex flex-col gap-3" onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api('/api/users', { body: form });
              setForm(null);
              load();
            } catch (err) {
              toast.show((err as Error).message);
            }
          }}>
            <Field label="Nome"><input required className="bo-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="E-mail"><input required type="email" className="bo-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Perfil"><select className="bo-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>{ROLES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Palavra-passe"><input required minLength={6} className="bo-input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            <button className="bo-btn primary justify-center">Criar</button>
          </form>
        )}
      </Modal>
      {toast.node}
    </BoLayout>
  );
}
