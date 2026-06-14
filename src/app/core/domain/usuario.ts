/**
 * Modelo de domínio do Usuário, em texto claro — existe apenas em memória.
 * Dados sensíveis (nome, email) são persistidos cifrados (ver UsuarioRow).
 */
export interface Usuario {
  id: number;
  uuid: string;
  /** CPF em claro (somente em memória; persistido como cpf_hash). */
  cpf: string;
  nome: string;
  email: string;
  sincronizado: boolean;
  perfis?: Perfil[];
}

/** Dados mínimos para criar um usuário. */
export interface NovoUsuario {
  cpf: string;
  nome: string;
  email: string;
  perfis?: number[];
}

/**
 * Forma persistida (linha da tabela `usuarios`). Campos sensíveis
 * cifrados; `sincronizado` como inteiro (0/1) por convenção do SQLite.
 */
export interface UsuarioRow {
  id: number;
  uuid: string;
  cpf_hash: string;
  nome_enc: string | null;
  email_enc: string | null;
  sincronizado: number;
}

/**
 * Modelo de domínio do Perfil (papel para controle de acesso).
 */
export interface Perfil {
  id: number;
  uuid: string;
  nome: string;
  descricao: string | null;
  ativo: boolean;
}

/** Dados mínimos para criar um perfil. */
export interface NovoPerfil {
  nome: string;
  descricao?: string;
}

/**
 * Forma persistida (linha da tabela `perfis`).
 */
export interface PerfilRow {
  id: number;
  uuid: string;
  nome: string;
  descricao: string | null;
  ativo: number;
}

/**
 * Relacionamento N:N entre usuário e perfil.
 */
export interface UsuarioPerfil {
  id: number;
  usuario_id: number;
  perfil_id: number;
  criado_em: string;
}
