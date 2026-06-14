/**
 * Tipo da configuração de ambiente. Fica em arquivo separado porque
 * `environment.ts` é substituído por `environment.development.ts` em builds de
 * dev (fileReplacements). Se o tipo morasse em `environment.ts`, o import
 * passaria a resolver para o próprio arquivo de dev e o tipo sumiria.
 *
 * Não colocar segredos aqui — apenas parâmetros operacionais.
 */
export interface AppEnvironment {
  production: boolean;
  /** Quando true, a sincronização usa o gateway simulado (sem backend real). */
  syncMock: boolean;
  /** Parâmetros de criptografia local (RNF005 / LGPD). */
  crypto: {
    /** Iterações do PBKDF2 para derivar a chave AES a partir do JWT. */
    pbkdf2Iterations: number;
    /** Tamanho do salt em bytes. */
    saltBytes: number;
    /** Tamanho do IV/nonce do AES-GCM em bytes. */
    ivBytes: number;
  };
  /** Parâmetros da camada de dados local (SQLite WASM / OPFS). */
  db: {
    /** Nome do arquivo no OPFS. */
    filename: string;
  };
  /** Parâmetros da sincronização eventual (RF008). */
  sync: {
    /** Quantidade máxima de registros por lote. */
    batchSize: number;
    /** Máximo de tentativas antes de mover para a fila de erros. */
    maxRetries: number;
    /** Configuração do gateway simulado (ignorado quando syncMock=false). */
    mock: {
      /** Latência artificial por lote, em ms. */
      latencyMs: number;
      /** Probabilidade [0..1] de rejeição de um registro, para teste de fila de erros. */
      rejectionRate: number;
    };
  };
}
