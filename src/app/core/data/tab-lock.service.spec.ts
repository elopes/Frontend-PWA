import { TabLockService } from './tab-lock.service';

/**
 * Testa a eleição da aba via Web Locks com um `navigator.locks` simulado.
 * O `request` real sempre retorna uma Promise; o mock reflete isso.
 */
describe('TabLockService', () => {
  let original: PropertyDescriptor | undefined;

  beforeEach(() => {
    original = Object.getOwnPropertyDescriptor(navigator, 'locks');
  });

  afterEach(() => {
    if (original) {
      Object.defineProperty(navigator, 'locks', original);
    } else {
      delete (navigator as unknown as { locks?: unknown }).locks;
    }
  });

  function setLocks(value: unknown): void {
    Object.defineProperty(navigator, 'locks', { value, configurable: true, writable: true });
  }

  /** Simula um LockManager cujo request entrega `lockValue` ao callback. */
  function grantingLocks(lockValue: unknown): void {
    setLocks({
      request: (_name: string, _opts: unknown, cb: (lock: unknown) => unknown) =>
        Promise.resolve(cb(lockValue)),
    });
  }

  it('aba primária: lock concedido => isPrimary true', async () => {
    grantingLocks({ name: 'my-app-db' });
    const svc = new TabLockService();
    await expectAsync(svc.acquire()).toBeResolvedTo(true);
    expect(svc.isPrimary()).toBeTrue();
  });

  it('aba secundária: lock indisponível (null) => isPrimary false', async () => {
    grantingLocks(null);
    const svc = new TabLockService();
    await expectAsync(svc.acquire()).toBeResolvedTo(false);
    expect(svc.isPrimary()).toBeFalse();
  });

  it('sem Web Locks API: best-effort => isPrimary true', async () => {
    setLocks(undefined);
    const svc = new TabLockService();
    await expectAsync(svc.acquire()).toBeResolvedTo(true);
    expect(svc.isPrimary()).toBeTrue();
  });
});
