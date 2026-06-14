import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DbService } from './db.service';
import { SqlValue } from './local-database';

/**
 * Teste de INTEGRAÇÃO do caminho real: DbService -> Web Worker -> SQLite WASM.
 *
 * Exercita o carregamento do worker, a inicialização do sqlite-wasm (VFS OPFS
 * SAHPool, com fallback para memória), a aplicação das migrations, o round-trip
 * de exec/query e a exportação do banco — coisas que os testes unitários (com
 * fake) não cobrem. A persistência OPFS entre recargas é validada manualmente
 * no navegador.
 */
describe('DbService (integração worker + sqlite-wasm)', () => {
  let db: DbService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), DbService],
    });
    db = TestBed.inject(DbService);
  });

  it('inicializa, aplica migrations e faz round-trip de insert/query', async () => {
    await db.init();

    const meta = await db.query<{ value: SqlValue }>(
      `SELECT value FROM schema_meta WHERE key = 'schema_version' LIMIT 1;`,
    );
    expect(meta.length).toBe(1);
    expect(Number(meta[0].value)).toBeGreaterThanOrEqual(1);

    // uuid aleatório: o teste é determinístico mesmo se o OPFS persistir.
    // Usa `empresas` (sem FK) para um round-trip independente de seed.
    const uuid = crypto.randomUUID();
    await db.exec(
      `INSERT INTO empresas (uuid, razao_social, cnpj, ativo, sincronizado)
       VALUES (?, ?, ?, 1, 0);`,
      [uuid, 'Empresa de Integração', '00000000000000'],
    );

    const rows = await db.query<{ uuid: SqlValue; razao_social: SqlValue }>(
      `SELECT uuid, razao_social FROM empresas WHERE uuid = ?;`,
      [uuid],
    );
    expect(rows.length).toBe(1);
    expect(rows[0].razao_social).toBe('Empresa de Integração');

    await db.exec(`DELETE FROM empresas WHERE uuid = ?;`, [uuid]);
  });

  it('exporta um arquivo SQLite válido (cabeçalho mágico)', async () => {
    await db.init();
    const bytes = await db.exportDatabase();
    expect(bytes.length).toBeGreaterThan(0);
    // Todo arquivo SQLite começa com os 15 chars "SQLite format 3" + um byte NUL.
    const header = new TextDecoder().decode(bytes.subarray(0, 15));
    expect(header).toBe('SQLite format 3');
    expect(bytes[15]).toBe(0);
  });
});
