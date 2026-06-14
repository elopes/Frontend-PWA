import { cpfHash, normalizeCpf } from './hash';

describe('hash (cpf_hash)', () => {
  it('normaliza removendo máscara do CPF', () => {
    expect(normalizeCpf('529.982.247-25')).toBe('52998224725');
    expect(normalizeCpf(' 111 222 333 44 ')).toBe('11122233344');
  });

  it('é determinístico: mesma entrada => mesmo hash', async () => {
    const a = await cpfHash('529.982.247-25');
    const b = await cpfHash('52998224725'); // mesmo CPF, máscara diferente
    expect(a).toBe(b);
  });

  it('produz hex SHA-256 (64 caracteres)', async () => {
    const h = await cpfHash('52998224725');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it('CPFs diferentes geram hashes diferentes', async () => {
    const a = await cpfHash('52998224725');
    const b = await cpfHash('11122233344');
    expect(a).not.toBe(b);
  });
});
