import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGrid, Library, Shield, LogOut, Gamepad2 } from 'lucide-react';
import { api, auth } from '../../lib/api';
import { LangToggle } from '../../lib/i18n';
import type { User } from '../../../shared/types';

export function useUser(): User | null {
  const nav = useNavigate();
  const loc = useLocation();
  const [user, setUser] = useState<User | null>(auth.user);
  useEffect(() => {
    if (!auth.token) {
      nav(`/login?next=${encodeURIComponent(loc.pathname)}`);
      return;
    }
    api<{ user: User }>('/api/auth/me').then((r) => setUser(r.user)).catch(() => undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return user;
}

export function BoLayout({ children, title, actions }: { children: ReactNode; title?: ReactNode; actions?: ReactNode }) {
  const user = useUser();
  const nav = useNavigate();
  const link = ({ isActive }: { isActive: boolean }) => `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold ${isActive ? 'bg-violet-600/30 text-white' : 'text-white/70 hover:bg-white/5'}`;
  return (
    <div className="bo min-h-full bg-[#0d0a1f] text-[#eef0ff] flex">
      <aside className="w-56 shrink-0 border-r border-white/10 p-4 hidden md:flex flex-col gap-1 sticky top-0 h-dvh">
        <Link to="/backoffice" className="mb-6 block">
          <div className="font-[Russo_One] text-2xl leading-none text-[#a78bfa]">TEAM <span className="text-[#22d3ee]">RACE</span></div>
          <div className="text-[10px] tracking-[0.25em] text-white/50 mt-1">BY EXPERIENCE SPORT</div>
        </Link>
        <NavLink to="/backoffice" end className={link}><LayoutGrid size={16} /> Projetos</NavLink>
        <NavLink to="/backoffice/bank" className={link}><Library size={16} /> Banco de desafios</NavLink>
        <NavLink to="/demo" className={link}><Gamepad2 size={16} /> Demonstração</NavLink>
        {user?.role === 'superadmin' && <NavLink to="/admin" className={link}><Shield size={16} /> Superadmin</NavLink>}
        <div className="mt-auto text-xs text-white/50">
          {user && <div className="mb-2"><div className="text-white/80 font-semibold">{user.name}</div>{user.email} · {user.role}</div>}
          <div className="flex items-center gap-2">
            <button className="bo-btn sm" onClick={async () => { await api('/api/auth/logout', { body: {} }).catch(() => undefined); auth.clear(); nav('/login'); }}><LogOut size={14} /> Sair</button>
            <LangToggle />
          </div>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        {(title || actions) && (
          <div className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-white/10 sticky top-0 z-20 bg-[#0d0a1f]/90 backdrop-blur">
            <div className="md:hidden font-[Russo_One] text-[#a78bfa] mr-2"><Link to="/backoffice">TR</Link></div>
            <h1 className="text-xl font-bold flex-1 min-w-0 truncate">{title}</h1>
            {actions}
          </div>
        )}
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
}

export function Field({ label, children, hint, className = '' }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="bo-label">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-white/45 mt-1">{hint}</span>}
    </label>
  );
}
