import { Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { LocalDatabase, SqlValue } from './local-database';
import { WorkerRequest, WorkerRequestPayload, WorkerResponse } from './sqlite.protocol';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './schema/migrations';

interface Pending {
  resolve: (value: WorkerResponse) => void;
  reject: (reason: Error) => void;
}

/**
 * Implementação de {@link LocalDatabase} sobre o sqlite.worker.
 *
 * Responsabilidades:
 * - criar e dialogar com o Web Worker (correlação por id);
 * - inicializar a base e aplicar as migrations pendentes;
 * - expor exec/query tipados às camadas superiores.
 */
@Injectable({ providedIn: 'root' })
export class DbService implements LocalDatabase {
  private worker: Worker | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private persistent = false;
  private storagePersisted = false;
  private initPromise: Promise<void> | null = null;

  init(): Promise<void> {
    // Idempotente: chamadas concorrentes compartilham a mesma inicialização.
    this.initPromise ??= this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    this.worker = new Worker(new URL('./sqlite.worker', import.meta.url), { type: 'module' });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.onMessage(event.data);
    this.worker.onerror = (event) => this.failAll(new Error(`sqlite.worker: ${event.message}`));

    const res = await this.send({ type: 'init', filename: environment.db.filename });
    if (res.ok && res.type === 'init') {
      this.persistent = res.persistent;
    }
    await this.requestPersistentStorage();
    await this.applyMigrations();
  }

  isPersistent(): boolean {
    return this.persistent;
  }

  /** Indica se o navegador marcou o armazenamento como persistente (anti-evicção). */
  isStoragePersisted(): boolean {
    return this.storagePersisted;
  }

  /**
   * Re-solicita armazenamento persistente sob demanda (ex.: usuário negou antes
   * e quer reverter sem mexer no menu do navegador). Retorna o estado final.
   */
  async requestPersistence(): Promise<boolean> {
    await this.requestPersistentStorage();
    return this.storagePersisted;
  }

  /**
   * Pede ao navegador para marcar o armazenamento como persistente, reduzindo
   * o risco de evicção automática sob pressão de disco. Best-effort.
   */
  private async requestPersistentStorage(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        this.storagePersisted = await navigator.storage.persist();
      }
    } catch {
      // Sem suporte / negado: segue (resta a exportação manual como backup).
    }
  }

  /** Exporta o banco inteiro como arquivo SQLite (.sqlite3). */
  async exportDatabase(): Promise<Uint8Array> {
    const res = await this.send({ type: 'export' });
    return res.ok && res.type === 'export' ? res.bytes : new Uint8Array();
  }

  async exec(sql: string, params: SqlValue[] = []): Promise<void> {
    await this.send({ type: 'exec', sql, params });
  }

  async query<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    const res = await this.send({ type: 'query', sql, params });
    return res.ok && res.type === 'query' ? (res.rows as T[]) : [];
  }

  /** Aplica em ordem as migrations ainda não executadas. */
  private async applyMigrations(): Promise<void> {
    // schema_meta precisa existir antes de consultar a versão.
    await this.exec(`CREATE TABLE IF NOT EXISTS schema_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
    const current = await this.currentVersion();
    if (current >= LATEST_SCHEMA_VERSION) {
      return;
    }
    for (const migration of MIGRATIONS) {
      if (migration.version <= current) {
        continue;
      }
      await this.exec(migration.sql);
      await this.exec(
        `INSERT INTO schema_meta (key, value) VALUES ('schema_version', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
        [String(migration.version)],
      );
    }
  }

  private async currentVersion(): Promise<number> {
    const rows = await this.query<{ value: SqlValue }>(
      `SELECT value FROM schema_meta WHERE key = 'schema_version' LIMIT 1;`,
    );
    return rows.length ? Number(rows[0].value) : 0;
  }

  private send(req: WorkerRequestPayload): Promise<WorkerResponse> {
    if (!this.worker) {
      return Promise.reject(new Error('DbService: worker não inicializado — chame init()'));
    }
    const id = this.nextId++;
    const message = { ...req, id } as WorkerRequest;
    return new Promise<WorkerResponse>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker!.postMessage(message);
    });
  }

  private onMessage(res: WorkerResponse): void {
    const pending = this.pending.get(res.id);
    if (!pending) {
      return;
    }
    this.pending.delete(res.id);
    if (res.ok) {
      pending.resolve(res);
    } else {
      pending.reject(new Error(res.error));
    }
  }

  private failAll(error: Error): void {
    for (const { reject } of this.pending.values()) {
      reject(error);
    }
    this.pending.clear();
  }
}
