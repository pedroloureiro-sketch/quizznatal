/**
 * Camada de persistência. Documentos JSON em tabelas simples, com dois drivers:
 *  - PostgreSQL / Supabase (quando DATABASE_URL está definido)
 *  - SQLite embutido (node:sqlite) para desenvolvimento e instalações simples
 */
import fs from 'node:fs';
import path from 'node:path';

export type Collection = 'users' | 'tokens' | 'projects' | 'challenges' | 'media' | 'sessions';
const COLLECTIONS: Collection[] = ['users', 'tokens', 'projects', 'challenges', 'media', 'sessions'];

export interface PutMeta {
  projectId?: string | null;
  key?: string | null;
}

export interface Store {
  driver: string;
  init(): Promise<void>;
  get<T>(c: Collection, id: string): Promise<T | null>;
  getByKey<T>(c: Collection, key: string): Promise<T | null>;
  list<T>(c: Collection, filter?: { projectId?: string | null }): Promise<T[]>;
  put<T extends { id: string }>(c: Collection, doc: T, meta?: PutMeta): Promise<T>;
  del(c: Collection, id: string): Promise<void>;
  delWhere(c: Collection, filter: { projectId: string }): Promise<void>;
  count(c: Collection): Promise<number>;
}

/* ---------------------------------- SQLite ---------------------------------- */
async function sqliteStore(file: string): Promise<Store> {
  // import dinâmico para não exigir sqlite quando se usa Postgres
  const { DatabaseSync } = await import('node:sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  const s: Store = {
    driver: `sqlite (${file})`,
    async init() {
      for (const c of COLLECTIONS) {
        db.exec(`CREATE TABLE IF NOT EXISTS ${c} (
          id TEXT PRIMARY KEY, project_id TEXT, key TEXT UNIQUE, data TEXT NOT NULL, updated_at INTEGER NOT NULL)`);
        db.exec(`CREATE INDEX IF NOT EXISTS ${c}_project ON ${c}(project_id)`);
      }
    },
    async get<T>(c: Collection, id: string) {
      const r = db.prepare(`SELECT data FROM ${c} WHERE id = ?`).get(id) as { data: string } | undefined;
      return r ? (JSON.parse(r.data) as T) : null;
    },
    async getByKey<T>(c: Collection, key: string) {
      const r = db.prepare(`SELECT data FROM ${c} WHERE key = ?`).get(key) as { data: string } | undefined;
      return r ? (JSON.parse(r.data) as T) : null;
    },
    async list<T>(c: Collection, filter?: { projectId?: string | null }) {
      let rows: Array<{ data: string }>;
      if (filter && 'projectId' in filter) {
        rows = (filter.projectId === null
          ? db.prepare(`SELECT data FROM ${c} WHERE project_id IS NULL ORDER BY updated_at DESC`).all()
          : db.prepare(`SELECT data FROM ${c} WHERE project_id = ? ORDER BY updated_at DESC`).all(filter.projectId!)) as Array<{ data: string }>;
      } else rows = db.prepare(`SELECT data FROM ${c} ORDER BY updated_at DESC`).all() as Array<{ data: string }>;
      return rows.map((r) => JSON.parse(r.data) as T);
    },
    async put<T extends { id: string }>(c: Collection, doc: T, meta: PutMeta = {}) {
      db.prepare(
        `INSERT INTO ${c} (id, project_id, key, data, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET project_id = excluded.project_id, key = excluded.key, data = excluded.data, updated_at = excluded.updated_at`,
      ).run(doc.id, meta.projectId ?? null, meta.key ?? null, JSON.stringify(doc), Date.now());
      return doc;
    },
    async del(c: Collection, id: string) {
      db.prepare(`DELETE FROM ${c} WHERE id = ?`).run(id);
    },
    async delWhere(c: Collection, filter: { projectId: string }) {
      db.prepare(`DELETE FROM ${c} WHERE project_id = ?`).run(filter.projectId);
    },
    async count(c: Collection) {
      return (db.prepare(`SELECT COUNT(*) AS n FROM ${c}`).get() as { n: number }).n;
    },
  };
  return s;
}

/* --------------------------------- Postgres --------------------------------- */
async function pgStore(url: string): Promise<Store> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({
    connectionString: url,
    max: 10,
    ssl: /supabase|sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined,
  });
  const q = (sql: string, params: unknown[] = []) => pool.query(sql, params);
  return {
    driver: 'postgres',
    async init() {
      for (const c of COLLECTIONS) {
        await q(`CREATE TABLE IF NOT EXISTS tr_${c} (
          id TEXT PRIMARY KEY, project_id TEXT, key TEXT UNIQUE, data JSONB NOT NULL, updated_at BIGINT NOT NULL)`);
        await q(`CREATE INDEX IF NOT EXISTS tr_${c}_project ON tr_${c}(project_id)`);
      }
    },
    async get(c, id) {
      const r = await q(`SELECT data FROM tr_${c} WHERE id = $1`, [id]);
      return r.rows[0]?.data ?? null;
    },
    async getByKey(c, key) {
      const r = await q(`SELECT data FROM tr_${c} WHERE key = $1`, [key]);
      return r.rows[0]?.data ?? null;
    },
    async list(c, filter) {
      let r;
      if (filter && 'projectId' in filter) {
        r = filter.projectId === null
          ? await q(`SELECT data FROM tr_${c} WHERE project_id IS NULL ORDER BY updated_at DESC`)
          : await q(`SELECT data FROM tr_${c} WHERE project_id = $1 ORDER BY updated_at DESC`, [filter.projectId]);
      } else r = await q(`SELECT data FROM tr_${c} ORDER BY updated_at DESC`);
      return r.rows.map((x) => x.data);
    },
    async put(c, doc, meta = {}) {
      await q(
        `INSERT INTO tr_${c} (id, project_id, key, data, updated_at) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (id) DO UPDATE SET project_id = EXCLUDED.project_id, key = EXCLUDED.key, data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
        [doc.id, meta.projectId ?? null, meta.key ?? null, JSON.stringify(doc), Date.now()],
      );
      return doc;
    },
    async del(c, id) {
      await q(`DELETE FROM tr_${c} WHERE id = $1`, [id]);
    },
    async delWhere(c, filter) {
      await q(`DELETE FROM tr_${c} WHERE project_id = $1`, [filter.projectId]);
    },
    async count(c) {
      const r = await q(`SELECT COUNT(*)::int AS n FROM tr_${c}`);
      return r.rows[0].n;
    },
  };
}

export async function createStore(): Promise<Store> {
  const url = process.env.DATABASE_URL;
  const store = url ? await pgStore(url) : await sqliteStore(process.env.SQLITE_FILE || path.resolve('data/teamrace.db'));
  await store.init();
  return store;
}
