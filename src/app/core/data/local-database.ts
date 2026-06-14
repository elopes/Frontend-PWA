import { InjectionToken } from '@angular/core';

/** Valor de parâmetro aceito em binds SQL. */
export type SqlValue = string | number | boolean | null;

/**
 * Contrato da base de dados local. A UI e as features dependem desta
 * abstração — nunca do worker SQLite diretamente — o que mantém o acoplamento
 * UI ↔ infraestrutura controlado e permite substituir a implementação por um
 * fake em testes.
 */
export interface LocalDatabase {
  /** Inicializa o backend (abre o arquivo OPFS) e aplica as migrations. */
  init(): Promise<void>;

  /** Executa um comando sem retorno de linhas (INSERT/UPDATE/DELETE/DDL). */
  exec(sql: string, params?: SqlValue[]): Promise<void>;

  /** Executa uma consulta e retorna as linhas como objetos. */
  query<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): Promise<T[]>;

  /** Indica se está rodando sobre OPFS (persistente) ou memória (fallback). */
  isPersistent(): boolean;

  /**
   * Serializa o banco inteiro como um arquivo SQLite (`.sqlite3`), para
   * backup/transporte offline (ex.: levar registros do canteiro à sede em
   * pendrive e importar no backend). Campos sensíveis seguem cifrados.
   */
  exportDatabase(): Promise<Uint8Array>;
}

/** Token de DI para injetar a base local sem acoplar à implementação concreta. */
export const LOCAL_DATABASE = new InjectionToken<LocalDatabase>('LOCAL_DATABASE');
