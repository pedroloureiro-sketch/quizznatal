import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { Server } from 'socket.io';
import { createStore } from './db';
import { makeAuth, hashPassword, publicUser, uid, hasRole, type UserRecord } from './auth';
import { SessionManager } from './sessions';
import { ActionError, rid } from './engine/session';
import { hostView, playerPrivate, publicView } from './engine/views';
import { blankProject, importBankIntoProject, seedDemo, seedGlobalBank } from './seed/demo';
import { ensureSeedMedia } from './seed/audio';
import type { Challenge, MediaItem, Project, Role } from '../shared/types';
import { THEME_PRESETS } from '../shared/theme';
import { generateBoard } from '../shared/board';

const PORT = Number(process.env.PORT || 3000);
const DATA = path.resolve(process.env.DATA_DIR || 'data');
const UPLOADS = path.join(DATA, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

const store = await createStore();
const auth = makeAuth(store);
const created = await auth.ensureSuperadmin();
ensureSeedMedia(UPLOADS);
const seeded = await seedGlobalBank(store);
const demo = await seedDemo(store);
const sessions = new SessionManager(store);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));

type AReq = Request & { user: UserRecord };
const wrap = (fn: (req: AReq, res: Response) => Promise<unknown>) => (req: Request, res: Response) => {
  fn(req as AReq, res).catch((e) => {
    const msg = (e as Error).message || 'error';
    res.status(e instanceof ActionError || /not_found|invalid/.test(msg) ? 400 : 500).json({ error: msg });
    if (!(e instanceof ActionError)) console.error('[api]', e);
  });
};

/* ---------------------------------------------------------------- info */
app.get('/api/info', (_req, res) => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i!.address);
  res.json({ name: 'Team Race by Experience Sport', lanIps: ips, publicUrl: process.env.PUBLIC_URL || null, driver: store.driver });
});

/* ---------------------------------------------------------------- auth */
app.post('/api/auth/login', wrap(async (req, res) => {
  const r = await auth.login(String(req.body.email || ''), String(req.body.password || ''));
  if (!r) return res.status(401).json({ error: 'invalid_credentials' });
  res.json(r);
}));
app.post('/api/auth/logout', wrap(async (req, res) => {
  const t = req.headers.authorization?.slice(7);
  if (t) await auth.logout(t);
  res.json({ ok: true });
}));
app.get('/api/auth/me', auth.require('animator'), wrap(async (req, res) => res.json({ user: publicUser(req.user) })));

/* ---------------------------------------------------------------- superadmin */
app.get('/api/users', auth.require('superadmin'), wrap(async (_req, res) => {
  const users = await store.list<UserRecord>('users');
  res.json(users.map(publicUser));
}));
app.post('/api/users', auth.require('superadmin'), wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email || !req.body.password) return res.status(400).json({ error: 'email_password_required' });
  if (await store.getByKey('users', email)) return res.status(400).json({ error: 'email_taken' });
  const u: UserRecord = {
    id: uid(), name: String(req.body.name || email), email, role: (req.body.role as Role) || 'animator', active: true, createdAt: Date.now(),
    passwordHash: hashPassword(String(req.body.password)),
  };
  await store.put('users', u, { key: email });
  res.json(publicUser(u));
}));
app.put('/api/users/:id', auth.require('superadmin'), wrap(async (req, res) => {
  const u = await store.get<UserRecord>('users', String(req.params.id));
  if (!u) return res.status(404).json({ error: 'not_found' });
  if (req.body.name) u.name = String(req.body.name);
  if (req.body.role) u.role = req.body.role;
  if (typeof req.body.active === 'boolean') {
    if (u.id === req.user.id && !req.body.active) return res.status(400).json({ error: 'cannot_disable_self' });
    u.active = req.body.active;
  }
  if (req.body.password) u.passwordHash = hashPassword(String(req.body.password));
  await store.put('users', u, { key: u.email });
  auth.invalidate();
  res.json(publicUser(u));
}));
app.delete('/api/users/:id', auth.require('superadmin'), wrap(async (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'cannot_delete_self' });
  await store.del('users', String(req.params.id));
  auth.invalidate();
  res.json({ ok: true });
}));
app.get('/api/stats', auth.require('superadmin'), wrap(async (_req, res) => {
  const live = sessions.liveSessions().filter((g) => g.s.status !== 'finished');
  res.json({
    users: await store.count('users'),
    projects: await store.count('projects'),
    challenges: await store.count('challenges'),
    media: await store.count('media'),
    sessions: await store.count('sessions'),
    liveSessions: live.map((g) => ({ code: g.s.code, name: g.s.name, status: g.s.status, participants: g.s.participants.length, teams: g.s.teams.length })),
    driver: store.driver,
  });
}));

/* ---------------------------------------------------------------- projetos */
app.get('/api/projects', auth.require('animator'), wrap(async (_req, res) => {
  const list = await store.list<Project>('projects');
  res.json(list.map(({ id, name, client, date, location, cover, archived, isDemo, updatedAt, theme, lang, teamsCount, participants }) => ({
    id, name, client, date, location, cover, archived, isDemo, updatedAt, lang, teamsCount, participants,
    theme: { primary: theme.primary, secondary: theme.secondary, bg: theme.bg, bg2: theme.bg2, fontDisplay: theme.fontDisplay },
  })));
}));
app.get('/api/projects/:id', auth.require('animator'), wrap(async (req, res) => {
  const p = await store.get<Project>('projects', String(req.params.id));
  if (!p) return res.status(404).json({ error: 'not_found' });
  res.json(p);
}));
app.post('/api/projects', auth.require('admin'), wrap(async (req, res) => {
  const preset = THEME_PRESETS[req.body.preset as string] ?? THEME_PRESETS.arcade;
  const p = blankProject({
    name: String(req.body.name || 'Novo evento'), client: String(req.body.client || ''), lang: req.body.lang === 'en' ? 'en' : 'pt',
    theme: { ...preset.theme }, ownerId: req.user.id,
  });
  await store.put('projects', p);
  if (req.body.importBank !== false) await importBankIntoProject(store, p, p.lang);
  res.json(p);
}));
app.put('/api/projects/:id', auth.require('admin'), wrap(async (req, res) => {
  const p = await store.get<Project>('projects', String(req.params.id));
  if (!p) return res.status(404).json({ error: 'not_found' });
  const next: Project = { ...p, ...req.body, id: p.id, createdAt: p.createdAt, updatedAt: Date.now() };
  if (!Array.isArray(next.board) || next.board.length < 4) next.board = generateBoard(next.cellsCount, next.categories, 2);
  await store.put('projects', next);
  // sessões em lobby recebem as alterações (tema, regras, circuito)
  for (const g of sessions.liveSessions()) if (g.s.projectId === p.id) await sessions.refresh(g);
  res.json(next);
}));
app.post('/api/projects/:id/duplicate', auth.require('admin'), wrap(async (req, res) => {
  const p = await store.get<Project>('projects', String(req.params.id));
  if (!p) return res.status(404).json({ error: 'not_found' });
  const copy: Project = { ...structuredClone(p), id: rid(10), name: `${p.name} (cópia)`, isDemo: false, archived: false, createdAt: Date.now(), updatedAt: Date.now(), ownerId: req.user.id };
  await store.put('projects', copy);
  const chs = await store.list<Challenge>('challenges', { projectId: p.id });
  for (const c of chs) await store.put('challenges', { ...c, id: rid(10), projectId: copy.id }, { projectId: copy.id });
  const media = await store.list<MediaItem>('media', { projectId: p.id });
  for (const m of media) await store.put('media', { ...m, id: rid(10), projectId: copy.id }, { projectId: copy.id });
  res.json(copy);
}));
app.post('/api/projects/:id/archive', auth.require('admin'), wrap(async (req, res) => {
  const p = await store.get<Project>('projects', String(req.params.id));
  if (!p) return res.status(404).json({ error: 'not_found' });
  p.archived = req.body.archived !== false;
  p.updatedAt = Date.now();
  await store.put('projects', p);
  res.json(p);
}));
app.delete('/api/projects/:id', auth.require('admin'), wrap(async (req, res) => {
  const id = String(req.params.id);
  await store.delWhere('challenges', { projectId: id });
  await store.delWhere('media', { projectId: id });
  for (const s of await sessions.listForProject(id)) await sessions.remove(s.id);
  await store.del('projects', id);
  res.json({ ok: true });
}));
app.post('/api/projects/:id/import-bank', auth.require('admin'), wrap(async (req, res) => {
  const p = await store.get<Project>('projects', String(req.params.id));
  if (!p) return res.status(404).json({ error: 'not_found' });
  const ids: string[] | undefined = req.body.ids;
  if (ids?.length) {
    let n = 0;
    for (const id of ids) {
      const c = await store.get<Challenge>('challenges', id);
      if (!c) continue;
      await store.put('challenges', { ...c, id: rid(10), projectId: p.id, createdAt: Date.now(), updatedAt: Date.now() }, { projectId: p.id });
      n++;
    }
    return res.json({ imported: n });
  }
  res.json({ imported: await importBankIntoProject(store, p, req.body.lang || p.lang, req.body.categoryKeys) });
}));

/* ---------------------------------------------------------------- desafios */
const scope = (q: unknown) => (q === 'global' || !q ? null : String(q));
app.get('/api/challenges', auth.require('animator'), wrap(async (req, res) => {
  res.json(await store.list<Challenge>('challenges', { projectId: scope(req.query.projectId) }));
}));
function cleanChallenge(b: Partial<Challenge>, base?: Challenge): Challenge {
  const now = Date.now();
  const c = { ...(base ?? {}), ...b } as Challenge;
  return {
    id: base?.id ?? rid(10), projectId: c.projectId ?? null, lang: c.lang === 'en' ? 'en' : 'pt', categoryKey: c.categoryKey || 'quiz',
    title: String(c.title || 'Sem título').slice(0, 120), description: c.description ?? '', instructions: c.instructions ?? '', hostNotes: c.hostNotes ?? '',
    difficulty: ([1, 2, 3].includes(Number(c.difficulty)) ? Number(c.difficulty) : 2) as 1 | 2 | 3, timeLimit: Math.max(5, Number(c.timeLimit) || 30),
    points: Math.max(0, Number(c.points) || 0), bonusCells: Math.max(0, Number(c.bonusCells) || 0), mode: c.mode || 'single', answerType: c.answerType || 'options',
    options: Array.isArray(c.options) ? c.options.map(String).filter((x) => x.trim()) : [], correctIndex: c.correctIndex == null || c.correctIndex === ('' as never) ? null : Number(c.correctIndex),
    acceptedAnswers: Array.isArray(c.acceptedAnswers) ? c.acceptedAnswers.map(String).filter(Boolean) : [], correctAnswer: c.correctAnswer ?? '',
    criteria: c.criteria ?? '', secret: c.secret ?? '', image: c.image ?? '', audio: c.audio ?? '', audioStart: Number(c.audioStart) || 0, audioEnd: Number(c.audioEnd) || 0,
    video: c.video ?? '', subtitles: c.subtitles ?? '', lyrics: String(c.lyrics ?? '').trim(), tags: Array.isArray(c.tags) ? c.tags : [], createdAt: base?.createdAt ?? now, updatedAt: now,
  };
}
app.post('/api/challenges', auth.require('admin'), wrap(async (req, res) => {
  const c = cleanChallenge(req.body);
  await store.put('challenges', c, { projectId: c.projectId });
  res.json(c);
}));
app.post('/api/challenges/import', auth.require('admin'), wrap(async (req, res) => {
  const projectId = scope(req.body.projectId);
  const items: Partial<Challenge>[] = Array.isArray(req.body.items) ? req.body.items : [];
  let n = 0;
  for (const it of items) {
    const { id, ...rest } = it;
    const c = cleanChallenge({ ...rest, projectId });
    await store.put('challenges', c, { projectId });
    n++;
  }
  res.json({ imported: n });
}));
app.put('/api/challenges/:id', auth.require('admin'), wrap(async (req, res) => {
  const base = await store.get<Challenge>('challenges', String(req.params.id));
  if (!base) return res.status(404).json({ error: 'not_found' });
  const c = cleanChallenge({ ...req.body, projectId: base.projectId }, base);
  await store.put('challenges', c, { projectId: c.projectId });
  res.json(c);
}));
app.post('/api/challenges/:id/duplicate', auth.require('admin'), wrap(async (req, res) => {
  const base = await store.get<Challenge>('challenges', String(req.params.id));
  if (!base) return res.status(404).json({ error: 'not_found' });
  const target = req.body.toGlobal ? null : req.body.projectId !== undefined ? scope(req.body.projectId) : base.projectId;
  const c: Challenge = { ...base, id: rid(10), projectId: target, title: target === base.projectId ? `${base.title} (cópia)` : base.title, createdAt: Date.now(), updatedAt: Date.now() };
  await store.put('challenges', c, { projectId: target });
  res.json(c);
}));
app.delete('/api/challenges/:id', auth.require('admin'), wrap(async (req, res) => {
  await store.del('challenges', String(req.params.id));
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------- multimédia */
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS),
    filename: (_req, file, cb) => cb(null, `${Date.now().toString(36)}-${rid(6)}${path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '')}`),
  }),
  limits: { fileSize: 300 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /^(image|audio|video)\//.test(file.mimetype) || /\.(srt|vtt|mp3|wav|m4a|mp4|webm|png|jpe?g|gif|webp|svg)$/i.test(file.originalname);
    cb(null, ok);
  },
});
const kindOf = (mime: string, name: string): MediaItem['kind'] =>
  /\.(srt|vtt)$/i.test(name) ? 'subtitle' : mime.startsWith('image/') ? 'image' : mime.startsWith('audio/') || /\.(m4a|mp3|wav)$/i.test(name) ? 'audio' : mime.startsWith('video/') ? 'video' : 'other';
app.post('/api/media', auth.require('admin'), upload.single('file'), wrap(async (req, res) => {
  const f = req.file;
  if (!f) return res.status(400).json({ error: 'invalid_file' });
  let url = `/media/${f.filename}`;
  // conversão SRT → WebVTT para o leitor do browser
  if (/\.srt$/i.test(f.originalname)) {
    const srt = fs.readFileSync(f.path, 'utf8');
    const vtt = 'WEBVTT\n\n' + srt.replace(/\r/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    const vttName = f.filename.replace(/\.srt$/i, '.vtt');
    fs.writeFileSync(path.join(UPLOADS, vttName), vtt);
    url = `/media/${vttName}`;
  }
  const m: MediaItem = {
    id: rid(10), projectId: scope(req.body.projectId), name: f.originalname, url, kind: kindOf(f.mimetype, f.originalname), size: f.size, createdAt: Date.now(),
  };
  await store.put('media', m, { projectId: m.projectId });
  res.json(m);
}));
app.get('/api/media', auth.require('animator'), wrap(async (req, res) => {
  res.json(await store.list<MediaItem>('media', { projectId: scope(req.query.projectId) }));
}));
app.delete('/api/media/:id', auth.require('admin'), wrap(async (req, res) => {
  const m = await store.get<MediaItem>('media', String(req.params.id));
  if (m && m.url.startsWith('/media/') && !m.url.startsWith('/media/seed/')) fs.rm(path.join(UPLOADS, path.basename(m.url)), () => undefined);
  await store.del('media', String(req.params.id));
  res.json({ ok: true });
}));
app.use('/media', express.static(UPLOADS, { maxAge: '1h' }));

/* ---------------------------------------------------------------- sessões */
app.get('/api/projects/:id/sessions', auth.require('animator'), wrap(async (req, res) => {
  res.json(await sessions.listForProject(String(req.params.id)));
}));
app.post('/api/projects/:id/sessions', auth.require('animator'), wrap(async (req, res) => {
  const g = await sessions.create(String(req.params.id), req.body.name);
  res.json({ id: g.s.id, code: g.s.code });
}));
app.post('/api/sessions/:id/refresh', auth.require('animator'), wrap(async (req, res) => {
  const g = await sessions.byId(String(req.params.id));
  if (!g) return res.status(404).json({ error: 'not_found' });
  await sessions.refresh(g);
  res.json({ ok: true });
}));
app.delete('/api/sessions/:id', auth.require('admin'), wrap(async (req, res) => {
  await sessions.remove(String(req.params.id));
  res.json({ ok: true });
}));

/** Demonstração: devolve (ou cria) uma sessão ativa do projeto demo */
app.get('/api/demo', wrap(async (req, res) => {
  const projects = await store.list<Project>('projects');
  const p = projects.find((x) => x.isDemo);
  if (!p) return res.status(404).json({ error: 'no_demo' });
  let g = sessions.liveSessions().find((x) => x.s.projectId === p.id && x.s.status !== 'finished');
  if (!g || req.query.fresh) g = await sessions.create(p.id, 'Sessão de demonstração');
  res.json({
    project: { id: p.id, name: p.name, client: p.client }, code: g.s.code, sessionId: g.s.id,
    teams: g.s.teams.map((t) => ({ id: t.id, name: t.name, color: t.color, pawn: t.pawn })),
  });
}));

/* ---------------------------------------------------------------- estático (produção) */
const dist = path.resolve('dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api|media|socket\.io).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

/* ---------------------------------------------------------------- tempo real */
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true }, pingInterval: 10000, pingTimeout: 8000, maxHttpBufferSize: 1e6 });
sessions.io = io;

type Ack = (r: unknown) => void;
const safeAck = (ack: unknown): Ack => (typeof ack === 'function' ? (ack as Ack) : () => undefined);
const errMsg = (e: unknown) => (e instanceof ActionError ? e.message : (console.error('[socket]', e), 'server_error'));

io.on('connection', (socket) => {
  const d = socket.data as { sessionId?: string; participantId?: string | null; host?: boolean; userRole?: Role };

  socket.on('time', (_t0: number, ack: unknown) => safeAck(ack)(Date.now()));

  socket.on('hello', async (msg: { code: string; role: 'screen' | 'host' | 'player'; token?: string; userToken?: string }, ack: unknown) => {
    const reply = safeAck(ack);
    try {
      const g = await sessions.byCodeOrLoad(String(msg.code || ''));
      if (!g) return reply({ error: 'session_not_found' });
      if (d.sessionId) {
        // troca de sessão no mesmo socket
        g.disconnect(d.participantId ?? null, !!d.host);
        socket.rooms.forEach((r) => r !== socket.id && socket.leave(r));
      }
      d.sessionId = g.s.id;
      d.participantId = null;
      d.host = false;
      socket.join(`pub:${g.s.id}`);
      const jp = sessions.joinPath(g.s.code);
      if (msg.role === 'host') {
        const u = await auth.userFromToken(msg.userToken);
        if (!hasRole(u, 'animator')) return reply({ error: 'unauthorized' });
        d.host = true;
        d.userRole = u!.role;
        socket.join(`host:${g.s.id}`);
        g.connect(null, true);
        socket.emit('host', hostView(g, jp));
      }
      if (msg.role === 'player' && msg.token) {
        const p = g.participantByToken(msg.token);
        if (!p) return reply({ error: 'invalid_token', state: publicView(g, jp) });
        d.participantId = p.id;
        socket.join(`p:${g.s.id}:${p.id}`);
        g.connect(p.id);
        socket.emit('me', playerPrivate(g, p.id));
      }
      socket.emit('state', publicView(g, jp));
      reply({ ok: true, sessionId: g.s.id });
    } catch (e) {
      reply({ error: errMsg(e) });
    }
  });

  socket.on('join', async (msg: { code: string; name: string; email?: string; teamId?: string; teamName?: string; captain?: boolean }, ack: unknown) => {
    const reply = safeAck(ack);
    try {
      const g = await sessions.byCodeOrLoad(String(msg.code || ''));
      if (!g) return reply({ error: 'session_not_found' });
      const r = g.join(msg);
      reply({ ok: true, token: r.token, participantId: r.participant.id });
    } catch (e) {
      reply({ error: errMsg(e) });
    }
  });

  socket.on('claim', async (msg: { code: string; teamId: string }, ack: unknown) => {
    const reply = safeAck(ack);
    try {
      const g = await sessions.byCodeOrLoad(String(msg.code || ''));
      if (!g) return reply({ error: 'session_not_found' });
      if (!g.project.isDemo) return reply({ error: 'demo_only' });
      const r = g.claimCaptain(msg.teamId);
      reply({ ok: true, token: r.token, participantId: r.participant.id });
    } catch (e) {
      reply({ error: errMsg(e) });
    }
  });

  const withGame = async (fn: (g: NonNullable<Awaited<ReturnType<typeof sessions.byId>>>) => void, ack: unknown) => {
    const reply = safeAck(ack);
    try {
      if (!d.sessionId) return reply({ error: 'no_session' });
      const g = await sessions.byId(d.sessionId);
      if (!g) return reply({ error: 'session_not_found' });
      fn(g);
      reply({ ok: true });
    } catch (e) {
      reply({ error: errMsg(e) });
    }
  };

  socket.on('roll', (msg: { turnId: string }, ack: unknown) =>
    withGame((g) => {
      if (!d.participantId) throw new ActionError('not_player');
      g.playerRoll(d.participantId, msg?.turnId);
    }, ack));

  socket.on('answer', (msg: { instanceId: string; answer: number | string }, ack: unknown) =>
    withGame((g) => {
      if (!d.participantId) throw new ActionError('not_player');
      g.playerAnswer(d.participantId, msg?.instanceId, msg?.answer);
    }, ack));

  socket.on('host', (msg: { type: string; payload?: Record<string, unknown> }, ack: unknown) =>
    withGame((g) => {
      if (!d.host) throw new ActionError('unauthorized');
      if (msg.type === 'refresh') {
        void sessions.refresh(g);
        return;
      }
      g.host(String(msg.type), msg.payload ?? {});
    }, ack));

  socket.on('disconnect', async () => {
    if (!d.sessionId) return;
    const g = await sessions.byId(d.sessionId);
    g?.disconnect(d.participantId ?? null, !!d.host);
  });
});

const restored = await sessions.restore();
server.listen(PORT, () => {
  console.log(`\n🏁 Team Race by Experience Sport — http://localhost:${PORT}`);
  console.log(`   Base de dados: ${store.driver}`);
  if (created) console.log(`   Superadmin criado: ${created.email} / ${created.password}  (animador: animador@teamrace.local / animador2026)`);
  if (seeded) console.log(`   Banco global: ${seeded} desafios`);
  if (demo) console.log(`   Projeto demo criado: ${demo.project.name} (${demo.challenges} desafios)`);
  if (restored) console.log(`   Sessões retomadas: ${restored}`);
});

const shutdown = async () => {
  await sessions.flushAll();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
