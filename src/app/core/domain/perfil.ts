/**
 * Perfis de acesso padrão do sistema.
 * A tabela `perfis` pode ser estendida via sincronização.
 */
export const PERFIS_PADRAO = {
  CAMPO: 'campo',
  COORDENADOR: 'coordenador',
  GESTAO: 'gestao',
  COMERCIAL: 'comercial',
} as const;

export type PerfilPadrao = typeof PERFIS_PADRAO[keyof typeof PERFIS_PADRAO];

export const LISTA_PERFIS_PADRAO = Object.values(PERFIS_PADRAO);
