import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { routes } from './app.routes';
import { DbService } from '@core/data/db.service';
import { TabLockService } from '@core/data/tab-lock.service';
import { LOCAL_DATABASE } from '@core/data/local-database';
import { CryptoService } from '@core/crypto/crypto.service';
import { KeyProvider, InMemoryKeyProvider } from '@core/crypto/key-provider';
import { SYNC_GATEWAY } from '@core/sync/sync.types';
import { MockSyncGateway } from '@core/sync/mock-sync.gateway';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),

    // --- Core: dados locais, criptografia e sincronização (Sprint 0) ---
    // A base local é exposta pela abstração LocalDatabase; a UI nunca depende
    // do worker SQLite diretamente.
    { provide: LOCAL_DATABASE, useExisting: DbService },
    CryptoService,
    // Sem JWT ainda (RF001): o segredo/salt vêm de um provider em memória.
    { provide: KeyProvider, useClass: InMemoryKeyProvider },
    // Backend ainda inexistente: sincronização simulada (frontend-only).
    { provide: SYNC_GATEWAY, useClass: MockSyncGateway },

    // No bootstrap: elege a aba primária (dona do banco) e só então inicializa
    // a base. A aba secundária NÃO abre o banco (evita fallback silencioso para
    // memória) — a UI a bloqueia e ela aguarda a vaga para se recarregar.
    // Falhas de init não derrubam a aplicação (offline-first): são logadas.
    provideAppInitializer(async () => {
      const tabLock = inject(TabLockService);
      const db = inject(DbService);
      const primary = await tabLock.acquire();
      if (!primary) {
        // Aba secundária: quando a primária fechar, recarrega para assumir.
        void tabLock.aguardarVaga().then(() => location.reload());
        return;
      }
      await db.init().catch((err: unknown) => {
        console.warn('[App] Falha ao inicializar a base local:', err);
      });
    }),
  ],
};
