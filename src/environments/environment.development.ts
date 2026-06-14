import { AppEnvironment } from './app-environment';

/**
 * Overrides de desenvolvimento. Substitui `environment.ts` em builds de dev
 * via `fileReplacements` no angular.json.
 */
export const environment: AppEnvironment = {
  production: false,
  syncMock: true,
  crypto: {
    pbkdf2Iterations: 100_000,
    saltBytes: 16,
    ivBytes: 12,
  },
  db: {
    filename: 'my-app.dev.sqlite3',
  },
  sync: {
    batchSize: 50,
    maxRetries: 3,
    mock: {
      // Latência e rejeições visíveis para exercitar retry e fila_erros em dev.
      latencyMs: 400,
      rejectionRate: 0.1,
    },
  },
};
