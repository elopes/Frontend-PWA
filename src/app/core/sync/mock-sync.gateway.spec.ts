import { MockSyncGateway } from './mock-sync.gateway';
import { SyncEnvelope } from './sync.types';

function envelope(uuid: string): SyncEnvelope {
  return { entidade: 'usuario', uuid, payload: { uuid } };
}

describe('MockSyncGateway', () => {
  let gateway: MockSyncGateway;

  beforeEach(() => {
    gateway = new MockSyncGateway();
  });

  it('aceita itens novos (rejectionRate 0 no ambiente de produção/teste)', async () => {
    const r = await gateway.enviarLote([envelope('a'), envelope('b')]);
    expect(r.aceitos.length).toBe(2);
    expect(r.rejeitados.length).toBe(0);
  });

  it('é idempotente por uuid: reenviar o mesmo lote não falha nem duplica', async () => {
    const lote = [envelope('a'), envelope('b')];
    await gateway.enviarLote(lote);
    const segundo = await gateway.enviarLote(lote);
    expect(segundo.aceitos).toEqual(['a', 'b']);
    expect(segundo.rejeitados.length).toBe(0);
  });
});
