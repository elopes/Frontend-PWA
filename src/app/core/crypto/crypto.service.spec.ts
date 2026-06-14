import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  let service: CryptoService;
  const salt = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);

  beforeEach(async () => {
    service = new CryptoService();
    await service.unlock('segredo-de-teste', salt);
  });

  it('cifra e decifra de volta o mesmo valor (round-trip)', async () => {
    const claro = 'Maria de Teste';
    const cifrado = await service.encrypt(claro);
    expect(cifrado).not.toBeNull();
    expect(cifrado).not.toBe(claro);
    expect(await service.decrypt(cifrado)).toBe(claro);
  });

  it('usa IV aleatório: cifrar o mesmo valor duas vezes gera saídas diferentes', async () => {
    const a = await service.encrypt('valor');
    const b = await service.encrypt('valor');
    expect(a).not.toBe(b);
    expect(await service.decrypt(a)).toBe('valor');
    expect(await service.decrypt(b)).toBe('valor');
  });

  it('preserva null/undefined como null (campos opcionais)', async () => {
    expect(await service.encrypt(null)).toBeNull();
    expect(await service.encrypt(undefined)).toBeNull();
    expect(await service.decrypt(null)).toBeNull();
  });

  it('lança erro ao cifrar sem chave derivada', async () => {
    const semChave = new CryptoService();
    expect(semChave.isUnlocked()).toBeFalse();
    await expectAsync(semChave.encrypt('x')).toBeRejected();
  });

  it('lock() descarta a chave da memória', () => {
    expect(service.isUnlocked()).toBeTrue();
    service.lock();
    expect(service.isUnlocked()).toBeFalse();
  });
});
