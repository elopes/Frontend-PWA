import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CryptoService } from '@core/crypto/crypto.service';
import { cpfHash } from '@core/crypto/hash';
import { UsuarioRow } from '@core/domain/usuario';
import { FakeLocalDatabase } from '@core/testing/fake-local-database';
import { LOCAL_DATABASE } from '../local-database';
import { UsuarioRepository } from './usuario.repository';

describe('UsuarioRepository', () => {
  let db: FakeLocalDatabase;
  let repo: UsuarioRepository;
  const cpf = '529.982.247-25';

  beforeEach(async () => {
    db = new FakeLocalDatabase();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        UsuarioRepository,
        CryptoService,
        { provide: LOCAL_DATABASE, useValue: db },
      ],
    });
    await TestBed.inject(CryptoService).unlock('segredo-de-teste', new Uint8Array(16));
    repo = TestBed.inject(UsuarioRepository);
  });

  it('persiste os campos sensíveis CIFRADOS e o cpf_hash em claro', async () => {
    await repo.criar({ cpf, nome: 'Maria de Teste', email: 'maria@example.com' });

    const row = db.tables.get('usuarios')![0] as unknown as UsuarioRow;
    // O nome e email NÃO podem aparecer em claro no armazenamento.
    expect(row.nome_enc).not.toBeNull();
    expect(row.nome_enc).not.toContain('Maria');
    expect(row.email_enc).not.toBeNull();
    expect(row.email_enc).not.toContain('maria@example.com');
    // O cpf_hash é determinístico e fica em claro para busca.
    expect(row.cpf_hash).toBe(await cpfHash(cpf));
    expect(row.sincronizado).toBe(0);
  });

  it('lê de volta decifrando para o modelo de domínio', async () => {
    await repo.criar({ cpf, nome: 'Maria de Teste', email: 'maria@example.com' });

    const lido = await repo.buscarPorCpf(cpf);
    expect(lido).not.toBeNull();
    expect(lido!.cpf).toBe(cpf);
    expect(lido!.nome).toBe('Maria de Teste');
    expect(lido!.email).toBe('maria@example.com');
    expect(lido!.sincronizado).toBeFalse();
  });

  it('lista pendentes e marca como sincronizado', async () => {
    const criado = await repo.criar({ cpf, nome: 'Maria', email: 'maria@example.com' });

    expect((await repo.listarPendentes(10)).length).toBe(1);

    await repo.marcarSincronizado(criado.uuid);
    expect((await repo.listarPendentes(10)).length).toBe(0);
  });
});
