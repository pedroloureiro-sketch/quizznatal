import type { User } from '../../shared/types';

const TOKEN_KEY = 'tr-auth';
export const auth = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  get user(): User | null {
    try {
      return JSON.parse(localStorage.getItem(TOKEN_KEY + '-user') || 'null');
    } catch {
      return null;
    }
  },
  set(token: string, user: User) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(TOKEN_KEY + '-user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY + '-user');
  },
};

export class ApiError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(path, {
    method: opts.method || (opts.body !== undefined || opts.form ? 'POST' : 'GET'),
    headers,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.includes('/auth/login')) {
      auth.clear();
      if (!location.pathname.startsWith('/login')) location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
    }
    throw new ApiError(data.error || 'error', res.status);
  }
  return data as T;
}

export async function uploadFile(file: File, projectId: string | null) {
  const fd = new FormData();
  fd.append('file', file);
  if (projectId) fd.append('projectId', projectId);
  return api('/api/media', { form: fd });
}

export function download(name: string, content: string, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** URL de inscrição: em localhost substitui pelo IP da rede local para os telemóveis */
let infoCache: Promise<{ lanIps: string[]; publicUrl: string | null }> | null = null;
export async function joinBaseUrl(): Promise<string> {
  infoCache ??= fetch('/api/info').then((r) => r.json());
  const info = await infoCache;
  if (info.publicUrl) return info.publicUrl.replace(/\/$/, '');
  const { protocol, hostname, port } = location;
  if ((hostname === 'localhost' || hostname === '127.0.0.1') && info.lanIps[0]) return `${protocol}//${info.lanIps[0]}${port ? ':' + port : ''}`;
  return location.origin;
}
