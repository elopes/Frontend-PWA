/**
 * Migrations da base local. Cada entrada é aplicada em ordem crescente de
 * `version`; a versão corrente é guardada em `schema_meta`.
 *
 * Schema fonte de verdade: `.github/specs/`.
 *
 * IMPORTANTE — migrations são HISTÓRICO append-only: nunca reescreva uma versão
 * já publicada. Para evoluir o schema, adicione uma nova versão. Assim bancos
 * existentes (dev/campo) convergem sem precisar limpar o OPFS.
 *
 * Convenções obrigatórias:
 * - Entidades usam `id INTEGER PK` (chave local) + `uuid` (global, UNIQUE) e
 *   flag `sincronizado` (0=pendente, 1=enviado).
 * - `cpf_hash` (SHA-256) para busca/longitudinalidade (NUNCA o CPF claro).
 * - Campos sensíveis cifrados em colunas `*_enc` (base64 de iv||ciphertext).
 * - `fila_erros` registra rejeições do sync (`tentativas` + `resolvido`).
 * - FKs são enforced (PRAGMA foreign_keys=ON no worker).
 */
export interface Migration {
  version: number;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    // v1 — schema original da fundação. Mantido como histórico.
    // NÃO editar esta entrada — migrations são append-only.
    version: 1,
    sql: `
      -- Metadados de esquema (chave-valor).
      CREATE TABLE IF NOT EXISTS schema_meta (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      -- Usuários: identidade longitudinal por cpf_hash; dados sensíveis cifrados.
      CREATE TABLE IF NOT EXISTS usuarios (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        uuid          TEXT NOT NULL UNIQUE,
        cpf_hash      TEXT NOT NULL,
        nome_enc      TEXT,
        email_enc     TEXT,
        sincronizado  INTEGER NOT NULL DEFAULT 0,
        criado_em     TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_usuarios_cpf_hash ON usuarios (cpf_hash);
      CREATE INDEX IF NOT EXISTS idx_usuarios_sync ON usuarios (sincronizado);

      -- Fila de erros de sincronização: rastreio sem perda de dados.
      CREATE TABLE IF NOT EXISTS fila_erros (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        entidade   TEXT NOT NULL,
        uuid       TEXT NOT NULL,
        motivo     TEXT NOT NULL,
        tentativas INTEGER NOT NULL DEFAULT 1,
        criado_em  TEXT NOT NULL,
        resolvido  INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_fila_erros_entidade ON fila_erros (entidade, uuid);
    `,
  },
  {
    // v2 — evolução para modelo genérico com controle de acesso por perfis.
    // Adiciona tabela de perfis e relacionamento N:N usuario_perfil.
    version: 2,
    sql: `
      -- Perfis (papéis) para controle de acesso.
      CREATE TABLE IF NOT EXISTS perfis (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        uuid      TEXT NOT NULL UNIQUE,
        nome      TEXT NOT NULL UNIQUE,
        descricao TEXT,
        ativo     INTEGER NOT NULL DEFAULT 1
      );

      -- Relacionamento N:N: um usuário pode ter múltiplos perfis.
      CREATE TABLE IF NOT EXISTS usuario_perfis (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id INTEGER NOT NULL,
        perfil_id  INTEGER NOT NULL,
        criado_em  TEXT NOT NULL,
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
        FOREIGN KEY (perfil_id) REFERENCES perfis (id),
        UNIQUE (usuario_id, perfil_id)
      );
      CREATE INDEX IF NOT EXISTS idx_usuario_perfis_usuario ON usuario_perfis (usuario_id);
      CREATE INDEX IF NOT EXISTS idx_usuario_perfis_perfil ON usuario_perfis (perfil_id);
    `,
  },
  {
    // v3 — tabela de empresas usada por fluxos de diagnóstico e testes de integração.
    version: 3,
    sql: `
      CREATE TABLE IF NOT EXISTS empresas (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        uuid          TEXT NOT NULL UNIQUE,
        razao_social  TEXT NOT NULL,
        cnpj          TEXT NOT NULL,
        ativo         INTEGER NOT NULL DEFAULT 1,
        sincronizado  INTEGER NOT NULL DEFAULT 0,
        criado_em     TEXT NOT NULL DEFAULT (datetime('now')),
        atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_empresas_sync ON empresas (sincronizado);
    `,
  },
];

/** Maior versão definida — alvo das migrations. */
export const LATEST_SCHEMA_VERSION = MIGRATIONS.reduce(
  (max, m) => Math.max(max, m.version),
  0,
);
