import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, auth } from '../lib/api';
import { errorText, useI18n } from '../lib/i18n';
import { ThemeScope } from '../lib/theme';
import { DEFAULT_THEME } from '../../shared/theme';
import { Brand, Particles } from '../components/ui';
import type { User } from '../../shared/types';

export default function Login() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const r = await api<{ token: string; user: User }>('/api/auth/login', { body: { email, password } });
      auth.set(r.token, r.user);
      nav(params.get('next') || (r.user.role === 'animator' ? '/backoffice' : '/backoffice'));
    } catch (e2) {
      setErr(errorText((e2 as Error).message, t));
    }
  };
  return (
    <ThemeScope theme={DEFAULT_THEME} className="min-h-full flex items-center justify-center p-6">
      <Particles kind="grid" />
      <form onSubmit={submit} className="tr-card relative p-8 w-full max-w-sm flex flex-col gap-4">
        <Brand />
        <input className="rounded-xl px-4 py-3 bg-black/30 border border-white/15" type="email" placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        <input className="rounded-xl px-4 py-3 bg-black/30 border border-white/15" type="password" placeholder={t('password')} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        {err && <div className="text-[var(--c-danger)] text-sm">{err}</div>}
        <button className="tr-btn">{t('login')}</button>
        <div className="text-xs opacity-60 leading-relaxed">
          Demo: <code>admin@teamrace.local</code> / <code>teamrace2026</code><br />Animador: <code>animador@teamrace.local</code> / <code>animador2026</code>
        </div>
      </form>
    </ThemeScope>
  );
}
