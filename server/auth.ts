import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { Store } from './db';
import type { Role, User } from '../shared/types';

export interface UserRecord extends User {
  passwordHash: string;
}
interface TokenRecord {
  id: string;
  userId: string;
  expiresAt: number;
}

export const uid = (n = 10) => crypto.randomBytes(n).toString('base64url').slice(0, n);

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt$${salt}$${h}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [, salt, h] = stored.split('$');
  if (!salt || !h) return false;
  const test = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(h, 'hex'));
}

export const publicUser = (u: UserRecord): User => ({
  id: u.id, name: u.name, email: u.email, role: u.role, active: u.active, createdAt: u.createdAt,
});

const ROLE_RANK: Record<Role, number> = { animator: 1, admin: 2, superadmin: 3 };
export const hasRole = (u: User | null | undefined, min: Role) => !!u && u.active && ROLE_RANK[u.role] >= ROLE_RANK[min];

export function makeAuth(store: Store) {
  const TTL = 1000 * 60 * 60 * 24 * 14;
  const cache = new Map<string, { user: UserRecord; at: number }>();

  async function login(email: string, password: string) {
    const u = await store.getByKey<UserRecord>('users', email.trim().toLowerCase());
    if (!u || !u.active || !verifyPassword(password, u.passwordHash)) return null;
    const token: TokenRecord = { id: crypto.randomBytes(24).toString('base64url'), userId: u.id, expiresAt: Date.now() + TTL };
    await store.put('tokens', token);
    return { token: token.id, user: publicUser(u) };
  }

  async function userFromToken(token?: string | null): Promise<UserRecord | null> {
    if (!token) return null;
    const c = cache.get(token);
    if (c && Date.now() - c.at < 30_000) return c.user;
    const t = await store.get<TokenRecord>('tokens', token);
    if (!t || t.expiresAt < Date.now()) return null;
    const u = await store.get<UserRecord>('users', t.userId);
    if (!u || !u.active) return null;
    cache.set(token, { user: u, at: Date.now() });
    return u;
  }

  async function logout(token: string) {
    cache.delete(token);
    await store.del('tokens', token);
  }

  function require(min: Role) {
    return async (req: Request, res: Response, next: NextFunction) => {
      const h = req.headers.authorization;
      const token = h?.startsWith('Bearer ') ? h.slice(7) : null;
      const u = await userFromToken(token);
      if (!hasRole(u, min)) {
        res.status(u ? 403 : 401).json({ error: u ? 'forbidden' : 'unauthorized' });
        return;
      }
      (req as Request & { user: UserRecord }).user = u!;
      next();
    };
  }

  async function ensureSuperadmin() {
    if ((await store.count('users')) > 0) return null;
    const email = (process.env.ADMIN_EMAIL || 'admin@teamrace.local').toLowerCase();
    const password = process.env.ADMIN_PASSWORD || 'teamrace2026';
    const u: UserRecord = {
      id: uid(), name: 'Superadmin', email, role: 'superadmin', active: true, createdAt: Date.now(), passwordHash: hashPassword(password),
    };
    await store.put('users', u, { key: email });
    const animator: UserRecord = {
      id: uid(), name: 'Animador Demo', email: 'animador@teamrace.local', role: 'animator', active: true, createdAt: Date.now(),
      passwordHash: hashPassword('animador2026'),
    };
    await store.put('users', animator, { key: animator.email });
    return { email, password };
  }

  return { login, logout, userFromToken, require, ensureSuperadmin, invalidate: () => cache.clear() };
}
export type Auth = ReturnType<typeof makeAuth>;
