import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { LOCAL_DATABASE } from '@core/data/local-database';
import { FakeLocalDatabase } from '@core/testing/fake-local-database';
import { SyncService } from './sync.service';
import { SyncBatchResult, SyncEnvelope, SyncGateway, SYNC_GATEWAY } from './sync.types';

/** Gateway de teste com comportamento controlável. */
class StubGateway extends SyncGateway {
  rejeitarUuids = new Set<string>();
  recebidos: SyncEnvelope[][] = [];

  async enviarLote(envelopes: SyncEnvelope[]): Promise<SyncBatchResult> {
    this.recebidos.push(envelopes);
    const aceitos: string[] = [];
    const rejeitados = [];
    for (const e of envelopes) {
      if (this.rejeitarUuids.has(e.uuid)) {
        rejeitados.push({ uuid: e.uuid, entidade: e.entidade, motivo: 'rejeitado no teste' });
      } else {
        aceitos.push(e.uuid);
      }
    }
    return { aceitos, rejeitados };
  }
}

function seedUsuario(db: FakeLocalDatabase, uuid: string): void {
  db.tables.set('usuarios', db.tables.get('usuarios') ?? []);
  db.tables.get('usuarios')!.push({
    uuid,
    cpf_hash: `hash-${uuid}`,
    nome_enc: 'cifrado',
    email_enc: 'cifrado',
    sincronizado: 0,
  });
}

describe('SyncService', () => {
  let db: FakeLocalDatabase;
  let gateway: StubGateway;
  let service: SyncService;

  beforeEach(() => {
    db = new FakeLocalDatabase();
    gateway = new StubGateway();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        SyncService,
        { provide: LOCAL_DATABASE, useValue: db },
        { provide: SYNC_GATEWAY, useValue: gateway },
      ],
    });
    service = TestBed.inject(SyncService);
  });

  it('marca como sincronizados os itens aceitos', async () => {
    seedUsuario(db, 'u1');
    seedUsuario(db, 'u2');

    const resumo = await service.sincronizar();

    expect(resumo.enviados).toBe(2);
    expect(resumo.aceitos).toBe(2);
    expect(resumo.rejeitados).toBe(0);
    expect(db.tables.get('usuarios')!.every((r) => r['sincronizado'] === 1)).toBeTrue();
  });

  it('é idempotente: segunda rodada não reenvia nada já sincronizado', async () => {
    seedUsuario(db, 'u1');
    await service.sincronizar();
    const resumo2 = await service.sincronizar();
    expect(resumo2.enviados).toBe(0);
  });

  it('registra rejeições em fila_erros sem perder o dado', async () => {
    seedUsuario(db, 'u1');
    gateway.rejeitarUuids.add('u1');

    const resumo = await service.sincronizar();

    expect(resumo.rejeitados).toBe(1);
    // O dado permanece pendente (não foi perdido).
    expect(db.tables.get('usuarios')![0]['sincronizado']).toBe(0);
    // E foi registrado na fila de erros.
    const fila = db.tables.get('fila_erros') ?? [];
    expect(fila.length).toBe(1);
    expect(fila[0]['uuid']).toBe('u1');
    expect(fila[0]['tentativas']).toBe(1);
    expect(fila[0]['resolvido']).toBe(0);
  });

  it('incrementa tentativas ao rejeitar o mesmo item novamente', async () => {
    seedUsuario(db, 'u1');
    gateway.rejeitarUuids.add('u1');

    await service.sincronizar();
    await service.sincronizar();

    const fila = db.tables.get('fila_erros')!;
    expect(fila.length).toBe(1);
    expect(fila[0]['tentativas']).toBe(2);
  });

  it('para de reenviar ao esgotar maxRetries (via fila_erros) — sem retry infinito', async () => {
    seedUsuario(db, 'u1');
    gateway.rejeitarUuids.add('u1');
    const max = environment.sync.maxRetries;

    // Esgota as tentativas: cada rodada reenvia e é rejeitada até o limite.
    for (let i = 0; i < max; i++) {
      await service.sincronizar();
    }

    // Atingido o limite, a fila para no teto e o dado permanece pendente
    // (não perdido) — o retry é governado por fila_erros, não por flag na tabela.
    expect(db.tables.get('usuarios')![0]['sincronizado']).toBe(0);
    expect(db.tables.get('fila_erros')![0]['tentativas']).toBe(max);
    expect(db.tables.get('fila_erros')![0]['resolvido']).toBe(0);
    expect(gateway.recebidos.length).toBe(max); // não reenviou além do limite

    // Rodada extra: o item esgotado não é mais selecionado nem reenviado.
    const resumo = await service.sincronizar();
    expect(resumo.enviados).toBe(0);
    expect(gateway.recebidos.length).toBe(max);
  });
});
