import { Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { SyncBatchResult, SyncEnvelope, SyncGateway, SyncRejection } from './sync.types';

/**
 * Gateway de sincronização SIMULADO (frontend-only). Substitui o backend
 * Oracle ainda inexistente:
 *
 * - aplica latência artificial configurável;
 * - é IDEMPOTENTE por uuid: uuids já aceitos retornam sucesso sem duplicar;
 * - rejeita uma fração dos itens novos (rejectionRate) para exercitar a
 *   fila de erros e o retry.
 *
 * A "aleatoriedade" da rejeição é DETERMINÍSTICA por uuid (sem Math.random),
 * para permitir testes reprodutíveis.
 */
@Injectable()
export class MockSyncGateway extends SyncGateway {
  private readonly aceitosConhecidos = new Set<string>();

  async enviarLote(envelopes: SyncEnvelope[]): Promise<SyncBatchResult> {
    await this.delay(environment.sync.mock.latencyMs);

    const aceitos: string[] = [];
    const rejeitados: SyncRejection[] = [];

    for (const env of envelopes) {
      if (this.aceitosConhecidos.has(env.uuid)) {
        // Idempotência: já aceito anteriormente -> sucesso sem duplicar.
        aceitos.push(env.uuid);
        continue;
      }
      if (this.deveRejeitar(env.uuid)) {
        rejeitados.push({
          uuid: env.uuid,
          entidade: env.entidade,
          motivo: 'rejeitado pelo gateway simulado',
        });
        continue;
      }
      this.aceitosConhecidos.add(env.uuid);
      aceitos.push(env.uuid);
    }

    return { aceitos, rejeitados };
  }

  /** Decisão determinística baseada no último byte hex do uuid. */
  private deveRejeitar(uuid: string): boolean {
    const rate = environment.sync.mock.rejectionRate;
    if (rate <= 0) {
      return false;
    }
    const ultimoHex = uuid.replace(/-/g, '').slice(-2);
    const valor = parseInt(ultimoHex, 16) / 255; // [0..1]
    return valor < rate;
  }

  private delay(ms: number): Promise<void> {
    if (ms <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
