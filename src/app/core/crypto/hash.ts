import { bytesToHex } from './base64';

/**
 * Normaliza um CPF removendo tudo que não for dígito.
 */
export function normalizeCpf(cpf: string): string {
  return (cpf ?? '').replace(/\D/g, '');
}

/**
 * Gera o `cpf_hash` (SHA-256, hex) usado como identificador interno para busca,
 * JOIN e longitudinalidade — conforme regra de negócio do core.
 *
 * É DETERMINÍSTICO (sem salt) de propósito: o mesmo CPF deve produzir o mesmo
 * hash em qualquer dispositivo, permitindo correlacionar o histórico do
 * usuário. O CPF em claro NUNCA é persistido — apenas o hash.
 */
export async function cpfHash(cpf: string): Promise<string> {
  const normalized = normalizeCpf(cpf);
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}
