import { inject, Injectable } from '@angular/core';
import { CryptoService } from '@core/crypto/crypto.service';
import { cpfHash } from '@core/crypto/hash';
import { NovoUsuario, Usuario, UsuarioRow } from '@core/domain/usuario';
import { LOCAL_DATABASE } from '../local-database';

/**
 * Repositório do Usuário. Concentra o mapeamento Row(cifrado) ↔ modelo de
 * domínio (claro): aqui — e somente aqui — os campos sensíveis são
 * cifrados/decifrados. As camadas superiores recebem sempre o modelo de
 * domínio, nunca a linha persistida.
 */
@Injectable({ providedIn: 'root' })
export class UsuarioRepository {
  private readonly db = inject(LOCAL_DATABASE);
  private readonly crypto = inject(CryptoService);

  /** Cria um usuário, cifrando os campos sensíveis e gerando o cpf_hash. */
  async criar(dados: NovoUsuario): Promise<Usuario> {
    const uuid = crypto.randomUUID();
    const hash = await cpfHash(dados.cpf);
    const agora = new Date().toISOString();

    const row: UsuarioRow = {
      id: 0, // será preenchido pelo DB
      uuid,
      cpf_hash: hash,
      nome_enc: (await this.crypto.encrypt(dados.nome))!,
      email_enc: (await this.crypto.encrypt(dados.email))!,
      sincronizado: 0,
    };

    await this.db.exec(
      `INSERT INTO usuarios
         (uuid, cpf_hash, nome_enc, email_enc, sincronizado, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [
        row.uuid,
        row.cpf_hash,
        row.nome_enc,
        row.email_enc,
        row.sincronizado,
        agora,
        agora,
      ],
    );

    return {
      id: row.id,
      uuid: row.uuid,
      cpf: dados.cpf,
      nome: dados.nome,
      email: dados.email,
      sincronizado: false,
    };
  }

  /** Busca por CPF usando o hash determinístico (longitudinalidade). */
  async buscarPorCpf(cpf: string): Promise<Usuario | null> {
    const hash = await cpfHash(cpf);
    const rows = await this.db.query<UsuarioRow>(
      `SELECT * FROM usuarios WHERE cpf_hash = ? LIMIT 1;`,
      [hash],
    );
    if (!rows.length) {
      return null;
    }
    const usuario = await this.fromRow(rows[0]);
    return { ...usuario, cpf };
  }

  /** Busca por email. */
  async buscarPorEmail(email: string): Promise<Usuario | null> {
    const emailEnc = (await this.crypto.encrypt(email))!;
    const rows = await this.db.query<UsuarioRow>(
      `SELECT * FROM usuarios WHERE email_enc = ? LIMIT 1;`,
      [emailEnc],
    );
    return rows.length ? this.fromRow(rows[0]) : null;
  }

  /** Lista usuários pendentes de sincronização. */
  async listarPendentes(limite: number): Promise<Usuario[]> {
    const rows = await this.db.query<UsuarioRow>(
      `SELECT * FROM usuarios WHERE sincronizado = 0 ORDER BY id LIMIT ?;`,
      [limite],
    );
    return Promise.all(rows.map((r) => this.fromRow(r)));
  }

  /** Marca como sincronizado após confirmação do gateway. */
  async marcarSincronizado(uuid: string): Promise<void> {
    await this.db.exec(`UPDATE usuarios SET sincronizado = 1 WHERE uuid = ?;`, [uuid]);
  }

  /** Mapeia a linha cifrada para o modelo de domínio em claro. */
  private async fromRow(row: UsuarioRow): Promise<Usuario> {
    return {
      id: row.id,
      uuid: row.uuid,
      // cpf_hash é irreversível por desenho; o CPF em claro só existe em memória.
      cpf: '',
      nome: (await this.crypto.decrypt(row.nome_enc)) ?? '',
      email: (await this.crypto.decrypt(row.email_enc)) ?? '',
      sincronizado: row.sincronizado === 1,
    };
  }
}

