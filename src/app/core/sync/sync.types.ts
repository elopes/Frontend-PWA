import { InjectionToken } from '@angular/core';
import { SqlValue } from '@core/data/local-database';

/**
 * Envelope enviado ao backend. O `uuid` serve como chave de idempotência:
 * reenviar o mesmo envelope NÃO deve duplicar o registro no servidor.
 * O payload carrega a linha tal como persistida — campos sensíveis seguem
 * CIFRADOS no transporte (LGPD).
 */
export interface SyncEnvelope {
  entidade: string;
  uuid: string;
  payload: Record<string, SqlValue>;
}

/** Rejeição de um item específico do lote. */
export interface SyncRejection {
  uuid: string;
  entidade: string;
  motivo: string;
}

/** Resultado do envio de um lote. */
export interface SyncBatchResult {
  aceitos: string[];
  rejeitados: SyncRejection[];
}

/** Resumo consolidado de uma rodada de sincronização. */
export interface SyncSummary {
  enviados: number;
  aceitos: number;
  rejeitados: number;
}

/**
 * Porta de saída da sincronização. A implementação concreta é injetada via
 * {@link SYNC_GATEWAY}, permitindo trocar o mock por um cliente HTTP real
 * (RF008) sem tocar na engine.
 */
export abstract class SyncGateway {
  abstract enviarLote(envelopes: SyncEnvelope[]): Promise<SyncBatchResult>;
}

export const SYNC_GATEWAY = new InjectionToken<SyncGateway>('SYNC_GATEWAY');
