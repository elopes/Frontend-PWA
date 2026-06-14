import { Injectable, signal } from '@angular/core';

/** Nome do lock exclusivo que representa "a aba dona do banco". */
const LOCK_NAME = 'my-app-db';

/**
 * Garante que apenas UMA aba use o banco persistente por vez.
 *
 * A VFS OPFS SAHPool é de conexão única: uma 2ª aba não consegue o arquivo e
 * cairia silenciosamente para memória (perda de dados). Este serviço usa a
 * Web Locks API para eleger a aba "primária" (dona do banco); as demais são
 * marcadas como secundárias e a UI as bloqueia.
 *
 * Roda na thread principal (window); coordena apenas abas da mesma origem.
 */
@Injectable({ providedIn: 'root' })
export class TabLockService {
  private readonly _isPrimary = signal<boolean | null>(null);
  /** null = indefinido; true = aba dona do banco; false = aba secundária. */
  readonly isPrimary = this._isPrimary.asReadonly();

  /**
   * Tenta tornar-se a aba primária. Resolve `true` se conseguiu (ou se a Web
   * Locks API não existe — best-effort), `false` se outra aba já é a dona.
   * Quando primária, mantém o lock vivo enquanto a aba existir.
   */
  acquire(): Promise<boolean> {
    const locks = this.lockManager();
    if (!locks) {
      // Sem Web Locks: segue best-effort (resta o aviso de "modo memória").
      this._isPrimary.set(true);
      return Promise.resolve(true);
    }
    return new Promise<boolean>((resolve) => {
      locks
        .request(LOCK_NAME, { mode: 'exclusive', ifAvailable: true }, (lock) => {
          if (!lock) {
            // Lock já tomado por outra aba → somos secundária.
            this._isPrimary.set(false);
            resolve(false);
            return;
          }
          this._isPrimary.set(true);
          resolve(true);
          // Segura o lock até a aba fechar (o navegador o libera no unload).
          return new Promise<void>(() => {});
        })
        .catch(() => {
          // Em erro inesperado, não trava o app.
          this._isPrimary.set(true);
          resolve(true);
        });
    });
  }

  /**
   * Aguarda a aba primária liberar o lock (ela foi fechada). Usado pela aba
   * secundária para se recuperar (recarregar e assumir). Resolve imediatamente
   * se a Web Locks API não existir.
   */
  aguardarVaga(): Promise<void> {
    const locks = this.lockManager();
    if (!locks) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      locks
        .request(LOCK_NAME, { mode: 'exclusive' }, () => {
          // Concedido: a primária liberou. Resolve e libera de imediato
          // (retorno void) para o reload re-adquirir limpo.
          resolve();
        })
        .catch(() => resolve());
    });
  }

  private lockManager(): LockManager | null {
    return typeof navigator !== 'undefined' && navigator.locks ? navigator.locks : null;
  }
}
