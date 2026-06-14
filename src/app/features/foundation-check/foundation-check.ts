import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { base64ToBytes, bytesToBase64 } from '@core/crypto/base64';
import { CryptoService } from '@core/crypto/crypto.service';
import { DbService } from '@core/data/db.service';
import { LOCAL_DATABASE } from '@core/data/local-database';
import { UsuarioRepository } from '@core/data/repositories/usuario.repository';
import { SyncService } from '@core/sync/sync.service';
import { SyncSummary } from '@core/sync/sync.types';

/**
 * Harness de verificação do Sprint 0 (fundação). Exercita, em uma tela, todo o
 * fluxo offline-first: derivação de chave, gravação cifrada, leitura
 * decifrada, persistência e sincronização simulada com fila de erros.
 *
 * Serve como evidência manual dos critérios de aceite da fundação; as features
 * de negócio (RF001+) substituirão esta tela.
 */
@Component({
  selector: 'app-foundation-check',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './foundation-check.html',
  styleUrl: './foundation-check.scss',
})
export class FoundationCheck implements OnInit {
  private readonly crypto = inject(CryptoService);
  private readonly db = inject(DbService);
  private readonly local = inject(LOCAL_DATABASE);
  private readonly usuarios = inject(UsuarioRepository);
  private readonly sync = inject(SyncService);

  protected readonly isolated = signal(globalThis.crossOriginIsolated === true);
  protected readonly persistente = signal<boolean | null>(null);
  /** Armazenamento marcado como persistente pelo navegador (anti-evicção). */
  protected readonly armazenamentoPersistente = signal<boolean | null>(null);
  /** Quantos usuários já existem no banco (prova de persistência no F5). */
  protected readonly totalUsuarios = signal<number | null>(null);
  protected readonly log = signal<string[]>([]);
  protected readonly executando = signal(false);
  /** Mensagem de retorno das ações (exportar / reativar persistência). */
  protected readonly acao = signal<{ texto: string; erro: boolean } | null>(null);

  /** Ao carregar a página: inicializa a base e mostra o que já está persistido. */
  async ngOnInit(): Promise<void> {
    try {
      await this.db.init();
      this.persistente.set(this.db.isPersistent());
      this.armazenamentoPersistente.set(this.db.isStoragePersisted());
      await this.atualizarTotal();
    } catch {
      // Erros detalhados são reportados ao rodar a verificação.
    }
  }

  /** Exporta o banco (.sqlite3) e dispara o download — backup/transporte offline. */
  protected async exportar(): Promise<void> {
    this.acao.set(null);
    try {
      const bytes = await this.db.exportDatabase();
      if (bytes.length === 0) {
        throw new Error('exportação retornou vazia');
      }
      const blob = new Blob([bytes as BlobPart], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `my-app-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.sqlite3`;
      a.click();
      URL.revokeObjectURL(url);
      this.acao.set({ texto: `Base exportada (${bytes.length} bytes) — download iniciado.`, erro: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const ioError = /SQLITE_IOERR|disk I\/O/i.test(msg);
      this.acao.set({
        texto: ioError
          ? `Falha de E/S ao exportar (${msg}). A base pode ter sido limpa com o app aberto — recarregue a página (F5) e tente de novo.`
          : `Falha ao exportar: ${msg}.`,
        erro: true,
      });
    }
  }

  /** Re-solicita armazenamento persistente (reverter um "negar" sem mexer no navegador). */
  protected async reativarPersistencia(): Promise<void> {
    this.acao.set(null);
    const ok = await this.db.requestPersistence();
    this.armazenamentoPersistente.set(ok);
    this.acao.set({
      texto: ok
        ? 'Armazenamento persistente ativado.'
        : 'O navegador não concedeu o armazenamento persistente (segue em best-effort). Verifique a permissão do site.',
      erro: !ok,
    });
  }

  protected async executar(): Promise<void> {
    this.executando.set(true);
    this.log.set([]);
    try {
      await this.db.init();
      this.persistente.set(this.db.isPersistent());
      const antes = this.totalUsuarios() ?? 0;
      this.add(`Persistência OPFS: ${this.db.isPersistent() ? 'sim' : 'fallback memória'}`);
      this.add(`Usuários no banco antes desta execução: ${antes}.`);

      // Deriva a chave a partir de um segredo de desenvolvimento (no RF001 será o JWT).
      // O salt é persistido para que dados gravados sejam decifráveis após recarregar.
      const salt = await this.obterSaltPersistido();
      await this.crypto.unlock('dev-secret-foundation-check', salt);
      this.add('Chave AES derivada (PBKDF2, 100k) — em memória.');

      // Grava um usuário com campos sensíveis cifrados.
      const cpf = '529.982.247-25';
      const criado = await this.usuarios.criar({
        cpf,
        nome: 'Maria de Teste',
        email: 'maria@example.com',
      });
      this.add(`Usuário criado (uuid ${criado.uuid.slice(0, 8)}…), sincronizado=${criado.sincronizado}.`);

      // Confirma que o disco guarda o valor CIFRADO, não o claro.
      const [row] = await this.local.query<{ nome_enc: string; cpf_hash: string }>(
        'SELECT nome_enc, cpf_hash FROM usuarios WHERE uuid = ?;',
        [criado.uuid],
      );
      this.add(`Em disco: nome_enc="${row.nome_enc.slice(0, 16)}…" (cifrado), cpf_hash="${row.cpf_hash.slice(0, 12)}…".`);

      // Lê de volta e decifra.
      const lido = await this.usuarios.buscarPorCpf(cpf);
      this.add(`Leitura decifrada: nome="${lido?.nome}", email="${lido?.email}".`);

      // Sincroniza com o gateway simulado.
      const resumo: SyncSummary = await this.sync.sincronizar();
      this.add(`Sync: enviados=${resumo.enviados}, aceitos=${resumo.aceitos}, rejeitados=${resumo.rejeitados}.`);

      // Idempotência: rodar de novo não deve reenviar nada já aceito.
      const resumo2 = await this.sync.sincronizar();
      this.add(`Sync (2ª rodada): enviados=${resumo2.enviados} (esperado 0 se tudo já aceito).`);

      const [{ total }] = await this.local.query<{ total: number }>(
        'SELECT COUNT(*) AS total FROM fila_erros;',
      );
      this.add(`Itens na fila_erros: ${total}.`);

      await this.atualizarTotal();
      this.add(`Usuários no banco agora: ${this.totalUsuarios()}.`);
      this.add('✔ Verificação concluída. Recarregue (F5): o total acima deve se manter.');
    } catch (err) {
      this.add(`Erro: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      this.executando.set(false);
    }
  }

  /** Atualiza a contagem de usuários persistidos. */
  private async atualizarTotal(): Promise<void> {
    const [{ total }] = await this.local.query<{ total: number }>(
      'SELECT COUNT(*) AS total FROM usuarios;',
    );
    this.totalUsuarios.set(total);
  }

  /**
   * Lê o salt do PBKDF2 de schema_meta ou cria e persiste um na 1ª execução.
   */
  private async obterSaltPersistido(): Promise<Uint8Array> {
    const rows = await this.local.query<{ value: string }>(
      `SELECT value FROM schema_meta WHERE key = 'crypto_salt_b64' LIMIT 1;`,
    );
    if (rows.length) {
      return base64ToBytes(rows[0].value);
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    await this.local.exec(
      `INSERT INTO schema_meta (key, value) VALUES ('crypto_salt_b64', ?);`,
      [bytesToBase64(salt)],
    );
    return salt;
  }

  private add(linha: string): void {
    this.log.update((atual) => [...atual, linha]);
  }
}
