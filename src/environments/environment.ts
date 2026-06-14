/**
 * Configuração de ambiente (default / produção).
 *
 * Em desenvolvimento, este arquivo é substituído por
 * `environment.development.ts` via `fileReplacements` no angular.json.
 * O tipo `AppEnvironment` mora em `app-environment.ts` (não substituído).
 *
 * Não colocar segredos aqui — apenas parâmetros operacionais.
 */
import { AppEnvironment } from './app-environment';

export const environment: AppEnvironment = {
  production: true,
  syncMock: true,
  crypto: {
    pbkdf2Iterations: 100_000,
    saltBytes: 16,
    ivBytes: 12,
  },
  db: {
    filename: 'my-app.sqlite3',
  },
  sync: {
    batchSize: 200,
    maxRetries: 3,
    mock: {
      latencyMs: 150,
      rejectionRate: 0,
    },
  },
};
