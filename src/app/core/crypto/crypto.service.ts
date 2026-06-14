import { Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { base64ToBytes, bytesToBase64 } from './base64';

/**
 * Serviço de criptografia de campo (RNF005 / LGPD).
 *
 * - Deriva uma chave AES-256-GCM a partir de um segredo (no MVP, o JWT) via
 *   PBKDF2 com 100.000 iterações.
 * - A `CryptoKey` é NÃO-EXTRAÍVEL e mantida apenas em memória; nunca é
 *   persistida nem logada.
 * - Cada campo é cifrado com um IV aleatório; o resultado empacota
 *   `iv || ciphertext` em base64, persistível em colunas `*_enc`.
 *
 * A obtenção do segredo e do salt é responsabilidade de um `KeyProvider`
 * (ver key-provider.ts), mantendo este serviço testável de forma isolada.
 */
@Injectable({ providedIn: 'root' })
export class CryptoService {
  private key: CryptoKey | null = null;

  /** Indica se há uma chave derivada disponível em memória. */
  isUnlocked(): boolean {
    return this.key !== null;
  }

  /**
   * Deriva e mantém em memória a chave AES a partir do segredo e do salt.
   * Idempotente: chamar novamente substitui a chave atual.
   */
  async unlock(secret: string, salt: Uint8Array): Promise<void> {
    if (!secret) {
      throw new Error('CryptoService.unlock: segredo vazio');
    }
    const baseKey = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      'PBKDF2',
      false,
      ['deriveKey'],
    );
    this.key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt as unknown as BufferSource,
        iterations: environment.crypto.pbkdf2Iterations,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false, // não-extraível
      ['encrypt', 'decrypt'],
    );
  }

  /** Descarta a chave da memória (logout / inatividade). */
  lock(): void {
    this.key = null;
  }

  /**
   * Cifra um valor de campo. Retorna base64 de `iv || ciphertext`.
   * `null`/`undefined` são preservados como `null` (campo opcional).
   */
  async encrypt(plaintext: string | null | undefined): Promise<string | null> {
    if (plaintext === null || plaintext === undefined) {
      return null;
    }
    const key = this.requireKey();
    const iv = crypto.getRandomValues(new Uint8Array(environment.crypto.ivBytes));
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      new TextEncoder().encode(plaintext),
    );
    const packed = new Uint8Array(iv.length + ciphertext.byteLength);
    packed.set(iv, 0);
    packed.set(new Uint8Array(ciphertext), iv.length);
    return bytesToBase64(packed);
  }

  /**
   * Decifra um valor produzido por {@link encrypt}. `null` retorna `null`.
   */
  async decrypt(packedBase64: string | null | undefined): Promise<string | null> {
    if (packedBase64 === null || packedBase64 === undefined) {
      return null;
    }
    const key = this.requireKey();
    const packed = base64ToBytes(packedBase64);
    const ivBytes = environment.crypto.ivBytes;
    const iv = packed.subarray(0, ivBytes);
    const ciphertext = packed.subarray(ivBytes);
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      ciphertext as unknown as BufferSource,
    );
    return new TextDecoder().decode(plaintext);
  }

  private requireKey(): CryptoKey {
    if (!this.key) {
      throw new Error('CryptoService: chave não derivada — chame unlock() antes de cifrar/decifrar');
    }
    return this.key;
  }
}
