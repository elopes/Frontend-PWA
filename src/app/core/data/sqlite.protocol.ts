import { SqlValue } from './local-database';

/** Protocolo de mensagens trocadas entre o DbService e o sqlite.worker. */

/** Conteúdo de uma requisição, sem o id de correlação. */
export type WorkerRequestPayload =
  | { type: 'init'; filename: string }
  | { type: 'exec'; sql: string; params: SqlValue[] }
  | { type: 'query'; sql: string; params: SqlValue[] }
  | { type: 'export' };

/** Requisição completa enviada ao worker (payload + id). */
export type WorkerRequest = WorkerRequestPayload & { id: number };

export type WorkerResponse =
  | { id: number; ok: true; type: 'init'; persistent: boolean }
  | { id: number; ok: true; type: 'exec' }
  | { id: number; ok: true; type: 'query'; rows: Record<string, SqlValue>[] }
  | { id: number; ok: true; type: 'export'; bytes: Uint8Array }
  | { id: number; ok: false; error: string };
