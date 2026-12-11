import crypto from 'node:crypto';
import type { Server } from 'socket.io';
import type { Store } from './db';
import type { Challenge, Project } from '../shared/types';
import { GameSession, freshState, type SessionDoc } from './engine/session';
import { hostView, playerPrivate, publicView } from './engine/views';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class SessionManager {
  private live = new Map<string, GameSession>();
  private byCode = new Map<string, string>();
  private saveTimers = new Map<string, NodeJS.Timeout>();
  private emitQueued = new Set<string>();
  io!: Server;

  constructor(private store: Store) {}

  joinPath(code: string) {
    return `/play/${code}`;
  }

  private hooks = {
    changed: (g: GameSession) => {
      this.queueEmit(g);
      this.queueSave(g);
    },
    fx: (g: GameSession, kind: string, data?: Record<string, unknown>) => {
      this.io?.to(`pub:${g.s.id}`).emit('fx', { kind, data: data ?? {}, at: Date.now() });
    },
    personal: () => {
      /* emitido em bloco no queueEmit */
    },
  };

  private queueEmit(g: GameSession) {
    if (this.emitQueued.has(g.s.id)) return;
    this.emitQueued.add(g.s.id);
    setImmediate(() => {
      this.emitQueued.delete(g.s.id);
      this.emitNow(g);
    });
  }

  emitNow(g: GameSession) {
    if (!this.io) return;
    const id = g.s.id;
    const jp = this.joinPath(g.s.code);
    this.io.to(`pub:${id}`).emit('state', publicView(g, jp));
    this.io.to(`host:${id}`).emit('host', hostView(g, jp));
    for (const p of g.s.participants) {
      const room = `p:${id}:${p.id}`;
      if (this.io.sockets.adapter.rooms.get(room)?.size) this.io.to(room).emit('me', playerPrivate(g, p.id));
    }
  }

  private queueSave(g: GameSession) {
    if (this.saveTimers.has(g.s.id)) return;
    this.saveTimers.set(
      g.s.id,
      setTimeout(() => {
        this.saveTimers.delete(g.s.id);
        void this.store.put('sessions', g.doc, { projectId: g.s.projectId, key: g.s.code }).catch((e) => console.error('[save]', e));
      }, 400),
    );
  }

  async flushAll() {
    for (const [id, t] of this.saveTimers) {
      clearTimeout(t);
      const g = this.live.get(id);
      if (g) await this.store.put('sessions', g.doc, { projectId: g.s.projectId, key: g.s.code });
    }
    this.saveTimers.clear();
  }

  private async newCode() {
    for (;;) {
      const code = Array.from({ length: 5 }, () => CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)]).join('');
      if (!(await this.store.getByKey('sessions', code))) return code;
    }
  }

  private async loadProject(projectId: string) {
    const project = await this.store.get<Project>('projects', projectId);
    if (!project) throw new Error('project_not_found');
    const challenges = await this.store.list<Challenge>('challenges', { projectId });
    return { project, challenges };
  }

  async create(projectId: string, name?: string) {
    const { project, challenges } = await this.loadProject(projectId);
    const code = await this.newCode();
    const state = freshState(project, code, name || `${project.name}`);
    const doc: SessionDoc = { id: state.id, state, pending: null, resumeTurnPhase: null, tokens: {} };
    await this.store.put('sessions', doc, { projectId, key: code });
    const g = new GameSession(doc, project, challenges, this.hooks);
    this.live.set(doc.id, g);
    this.byCode.set(code, doc.id);
    return g;
  }

  /** Recarrega projeto (tema, regras, desafios) numa sessão em curso */
  async refresh(g: GameSession) {
    const { project, challenges } = await this.loadProject(g.s.projectId);
    g.project = project;
    g.challenges = new Map(challenges.map((c) => [c.id, c]));
    if (g.s.status === 'lobby') g.s.board = project.board.map((c) => ({ ...c }));
    g.s.version++;
    this.hooks.changed(g);
  }

  async byCodeOrLoad(code: string): Promise<GameSession | null> {
    code = code.toUpperCase();
    const id = this.byCode.get(code);
    if (id && this.live.has(id)) return this.live.get(id)!;
    const doc = await this.store.getByKey<SessionDoc>('sessions', code);
    if (!doc) return null;
    return this.hydrate(doc);
  }

  async byId(id: string) {
    if (this.live.has(id)) return this.live.get(id)!;
    const doc = await this.store.get<SessionDoc>('sessions', id);
    return doc ? this.hydrate(doc) : null;
  }

  private async hydrate(doc: SessionDoc) {
    if (this.live.has(doc.id)) return this.live.get(doc.id)!;
    const { project, challenges } = await this.loadProject(doc.state.projectId);
    const g = new GameSession(doc, project, challenges, this.hooks);
    this.live.set(doc.id, g);
    this.byCode.set(doc.state.code, doc.id);
    g.resume();
    return g;
  }

  /** Retoma sessões ativas após reinício do servidor */
  async restore() {
    const docs = await this.store.list<SessionDoc>('sessions');
    let n = 0;
    for (const d of docs) {
      if (d.state.status === 'finished' || Date.now() - d.state.createdAt > 1000 * 60 * 60 * 24 * 3) continue;
      try {
        await this.hydrate(d);
        n++;
      } catch (e) {
        console.warn('[restore] falhou', d.state.code, (e as Error).message);
      }
    }
    return n;
  }

  async listForProject(projectId: string) {
    const docs = await this.store.list<SessionDoc>('sessions', { projectId });
    return docs.map((d) => {
      const g = this.live.get(d.id);
      const s = g ? g.s : d.state;
      return {
        id: s.id, code: s.code, name: s.name, status: s.status, createdAt: s.createdAt, participants: s.participants.length, teams: s.teams.length, live: !!g,
      };
    });
  }

  async remove(id: string) {
    const g = this.live.get(id);
    if (g) {
      g.dispose();
      this.live.delete(id);
      this.byCode.delete(g.s.code);
      this.io?.to(`pub:${id}`).emit('closed');
    }
    await this.store.del('sessions', id);
  }

  liveCount() {
    return [...this.live.values()].filter((g) => g.s.status !== 'finished').length;
  }
  liveSessions() {
    return [...this.live.values()];
  }
}
