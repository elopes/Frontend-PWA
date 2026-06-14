import { Injectable } from '@angular/core';

/**
 * Fonte do segredo e do salt usados pelo {@link CryptoService} para derivar a
 * chave AES.
 *
 * No MVP (RF001) o segredo será o JWT da sessão autenticada e o salt será
 * persistido localmente na primeira execução. Esta abstração existe para
 * desacoplar a derivação de chave da autenticação, permitindo testar a
 * criptografia de forma isolada (ver InMemoryKeyProvider).
 */
export abstract class KeyProvider {
  /** Segredo do qual a chave é derivada (ex.: JWT). `null` quando bloqueado. */
  abstract getSecret(): string | null;
  /** Salt estável do PBKDF2; deve ser consistente entre recargas. */
  abstract getSalt(): Uint8Array;
}

/**
 * Implementação em memória para Sprint 0 / testes. NÃO derruba o segredo em
 * disco. Em produção será substituída por um provider que extrai o segredo do
 * JWT e lê o salt persistido.
 */
@Injectable()
export class InMemoryKeyProvider extends KeyProvider {
  private secret: string | null = null;
  private salt: Uint8Array = new Uint8Array(0);

  setSecret(secret: string | null): void {
    this.secret = secret;
  }

  setSalt(salt: Uint8Array): void {
    this.salt = salt;
  }

  getSecret(): string | null {
    return this.secret;
  }

  getSalt(): Uint8Array {
    return this.salt;
  }
}
