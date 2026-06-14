import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { LOCAL_DATABASE, SqlValue } from '@core/data/local-database';
import { SYNC_GATEWAY, SyncEnvelope, SyncRejection, SyncSummary } from './sync.types';

/** Tabela elegível à sincronização (entidade lógica ↔ tabela física). */
interface SyncableTable {
  entidade: string;
  tabela: string;
  /** Coluna usada para ordenar o envio (FIFO). Nem toda tabela tem `criado_em`. */
  ordem: string;
}

/**
 * Engine de sincronização eventual (RF008 / RNF001).
 *
 * Para cada tabela elegível: coleta registros pendentes (`sincronizado = 0`),
 * descarta os que já esgotaram o retry (ver abaixo), monta um lote com
 * idempotência por uuid e envia ao gateway. Itens aceitos são marcados como
 * sincronizados; itens rejeitados são registrados em `fila_erros` (sem perda
 * de dados).
 *
 * Controle de retry SEM coluna `bloqueado` (alinhado ao Modelo Final): a
 * rastreabilidade do retry vive em `fila_erros` (`tentativas` + `resolvido`).
 * Um registro deixa de ser reenviado quando existe entrada em `fila_erros` com
 * `tentativas >= maxRetries` e `resolvido = 0` — evitando retry infinito de
 * itens fadados a falhar. O dado NÃO é perdido: permanece `sincronizado = 0` e
 * fica na `fila_erros`, aguardando intervenção (corrigir e marcar
 * `resolvido = 1` reabilita o reenvio).
 *
 * A operação offline nunca é bloqueada por esta engine — ela apenas drena o
 * que já foi persistido localmente.
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private readonly db = inject(LOCAL_DATABASE);
  private readonly gateway = inject(SYNC_GATEWAY);

  // Tabelas drenadas pelo sync. Demais entidades transacionais (atendimentos,
  // encaminhamentos, visitas) entram aqui à medida que seus RFs forem entregues.
  private static readonly TABELAS: SyncableTable[] = [
    { entidade: 'usuario', tabela: 'usuarios', ordem: 'id' },
  ];

  async sincronizar(): Promise<SyncSummary> {
    const resumo: SyncSummary = { enviados: 0, aceitos: 0, rejeitados: 0 };

    for (const { entidade, tabela, ordem } of SyncService.TABELAS) {
      const pendentes = await this.db.query<Record<string, SqlValue>>(
        `SELECT * FROM ${tabela} WHERE sincronizado = 0 ORDER BY ${ordem} LIMIT ?;`,
        [environment.sync.batchSize],
      );
      if (pendentes.length === 0) {
        continue;
      }

      // Descarta itens que já esgotaram o retry (registro em fila_erros com
      // tentativas >= maxRetries e ainda não resolvido).
      const esgotados = await this.uuidsEsgotados(entidade);
      const enviaveis = pendentes.filter((row) => !esgotados.has(String(row['uuid'])));
      if (enviaveis.length === 0) {
        continue;
      }

      const envelopes: SyncEnvelope[] = enviaveis.map((row) => ({
        entidade,
        uuid: String(row['uuid']),
        payload: row,
      }));

      const resultado = await this.gateway.enviarLote(envelopes);
      resumo.enviados += envelopes.length;
      resumo.aceitos += resultado.aceitos.length;
      resumo.rejeitados += resultado.rejeitados.length;

      for (const uuid of resultado.aceitos) {
        await this.db.exec(`UPDATE ${tabela} SET sincronizado = 1 WHERE uuid = ?;`, [uuid]);
      }
      for (const rejeicao of resultado.rejeitados) {
        await this.registrarErro(rejeicao);
      }
    }

    return resumo;
  }

  /**
   * Conjunto de uuids (de uma entidade) cujo retry está esgotado: existe um
   * registro em `fila_erros` com `tentativas >= maxRetries` e `resolvido = 0`.
   * A filtragem por limite/resolução é feita em memória para manter o SQL
   * simples (compatível com o fake de testes).
   */
  private async uuidsEsgotados(entidade: string): Promise<Set<string>> {
    const rows = await this.db.query<{ uuid: string; tentativas: number; resolvido: number }>(
      `SELECT uuid, tentativas, resolvido FROM fila_erros WHERE entidade = ?;`,
      [entidade],
    );
    const esgotados = new Set<string>();
    for (const r of rows) {
      if (Number(r.resolvido) === 0 && Number(r.tentativas) >= environment.sync.maxRetries) {
        esgotados.add(r.uuid);
      }
    }
    return esgotados;
  }

  /**
   * Upsert na fila de erros: cria ou incrementa as tentativas do registro.
   * Retorna o número de tentativas acumuladas após esta rejeição.
   */
  private async registrarErro(rejeicao: SyncRejection): Promise<number> {
    const existentes = await this.db.query<{ id: number; tentativas: number }>(
      `SELECT id, tentativas FROM fila_erros WHERE entidade = ? AND uuid = ? LIMIT 1;`,
      [rejeicao.entidade, rejeicao.uuid],
    );

    if (existentes.length === 0) {
      await this.db.exec(
        `INSERT INTO fila_erros (entidade, uuid, motivo, tentativas, criado_em, resolvido)
         VALUES (?, ?, ?, 1, ?, 0);`,
        [rejeicao.entidade, rejeicao.uuid, rejeicao.motivo, new Date().toISOString()],
      );
      return 1;
    }

    const atual = existentes[0];
    const tentativas = Math.min(atual.tentativas + 1, environment.sync.maxRetries);
    await this.db.exec(`UPDATE fila_erros SET tentativas = ?, motivo = ? WHERE id = ?;`, [
      tentativas,
      rejeicao.motivo,
      atual.id,
    ]);
    return tentativas;
  }
}
