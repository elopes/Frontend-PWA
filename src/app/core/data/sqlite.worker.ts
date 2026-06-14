/// <reference lib="webworker" />
import sqlite3InitModule, {
  type BindingSpec,
  type Database,
  type Sqlite3Static,
  type SqlValue as LibSqlValue,
} from '@sqlite.org/sqlite-wasm';
import type { SqlValue } from './local-database';
import type { WorkerRequest, WorkerResponse } from './sqlite.protocol';

/**
 * Worker dedicado ao SQLite WASM. Mantém a VFS síncrona de OPFS fora da thread
 * de UI (requisito da API OPFS-sync, que depende de SharedArrayBuffer e, por
 * isso, de cross-origin isolation — ver COOP/COEP no angular.json).
 */

/**
 * O tipo do default export omite intencionalmente os parâmetros do Emscripten.
 * Recriamos a assinatura mínima que precisamos (locateFile) via cast.
 */
type InitModule = (config?: { locateFile?: (file: string) => string }) => Promise<Sqlite3Static>;
const initModule = sqlite3InitModule as unknown as InitModule;

let sqlite3: Sqlite3Static | null = null;
let db: Database | null = null;
let persistent = false;

async function init(filename: string): Promise<boolean> {
  // O .wasm é servido na raiz (ver assets do angular.json).
  sqlite3 = await initModule({ locateFile: (file: string) => `/${file}` });

  // Persistência via VFS "OPFS SAHPool": usa FileSystemSyncAccessHandle, NÃO
  // depende do worker-proxy assíncrono (sqlite3-opfs-async-proxy.js) nem de
  // SharedArrayBuffer/cross-origin isolation. É a opção mais robusta com
  // bundlers (Vite/esbuild) e a que mantém os dados no notebook do usuário.
  if (typeof sqlite3.installOpfsSAHPoolVfs === 'function') {
    try {
      const pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'my-app-opfs' });
      // SAHPool exige caminho ABSOLUTO (doc oficial).
      const path = filename.startsWith('/') ? filename : `/${filename}`;
      db = new pool.OpfsSAHPoolDb(path);
      persistent = true;
      db.exec('PRAGMA foreign_keys = ON;');
      return persistent;
    } catch (err) {
      // OPFS indisponível/bloqueado (ex.: modo privado): cai para memória.
      console.warn('[sqlite.worker] OPFS SAHPool indisponível, usando memória:', err);
    }
  }

  // Fallback: base transitória em memória (não persiste).
  db = new sqlite3.oo1.DB(filename, 'c');
  persistent = false;
  db.exec('PRAGMA foreign_keys = ON;');
  return persistent;
}

function requireDb(): Database {
  if (!db) {
    throw new Error('sqlite.worker: base não inicializada');
  }
  return db;
}

function run(sql: string, params: SqlValue[]): void {
  requireDb().exec({ sql, bind: params as BindingSpec });
}

function select(sql: string, params: SqlValue[]): Record<string, SqlValue>[] {
  const rows: Record<string, LibSqlValue>[] = [];
  requireDb().exec({ sql, bind: params as BindingSpec, rowMode: 'object', resultRows: rows });
  return rows as Record<string, SqlValue>[];
}

/** Serializa o banco inteiro como um arquivo SQLite (.sqlite3) em bytes. */
function exportDb(): Uint8Array {
  if (!sqlite3) {
    throw new Error('sqlite.worker: sqlite3 não inicializado');
  }
  return sqlite3.capi.sqlite3_js_db_export(requireDb());
}

self.onmessage = async (event: MessageEvent<WorkerRequest>): Promise<void> => {
  const req = event.data;
  try {
    let response: WorkerResponse;
    switch (req.type) {
      case 'init': {
        const isPersistent = await init(req.filename);
        response = { id: req.id, ok: true, type: 'init', persistent: isPersistent };
        break;
      }
      case 'exec': {
        run(req.sql, req.params);
        response = { id: req.id, ok: true, type: 'exec' };
        break;
      }
      case 'query': {
        const rows = select(req.sql, req.params);
        response = { id: req.id, ok: true, type: 'query', rows };
        break;
      }
      case 'export': {
        const bytes = exportDb();
        response = { id: req.id, ok: true, type: 'export', bytes };
        break;
      }
      default: {
        const exhaustive: never = req;
        throw new Error(`sqlite.worker: requisição desconhecida ${JSON.stringify(exhaustive)}`);
      }
    }
    (self as DedicatedWorkerGlobalScope).postMessage(response);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    (self as DedicatedWorkerGlobalScope).postMessage({ id: req.id, ok: false, error });
  }
};
