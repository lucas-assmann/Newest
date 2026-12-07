import { parseCorsOrigins, validateEnv } from './env';

const base = {
  DATABASE_URL: 'postgresql://x',
  JWT_SECRET: 's'.repeat(32),
  CLOUDINARY_CLOUD_NAME: 'newest',
};

describe('validateEnv', () => {
  it('falha ao subir se faltar DATABASE_URL ou JWT_SECRET, dizendo qual', () => {
    const { DATABASE_URL, JWT_SECRET, ...rest } = base;
    expect(() => validateEnv({ ...rest, JWT_SECRET })).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({ ...rest, DATABASE_URL })).toThrow(/JWT_SECRET/);
  });

  it('falha ao subir com JWT_SECRET curto (menos de 32 caracteres)', () => {
    expect(() => validateEnv({ ...base, JWT_SECRET: 's'.repeat(31) })).toThrow(
      /JWT_SECRET/,
    );
    expect(validateEnv({ ...base, JWT_SECRET: 's'.repeat(32) })).toBeTruthy();
  });

  it('falha ao subir sem CLOUDINARY_CLOUD_NAME ou com nome estranho', () => {
    const semConta: Record<string, unknown> = { ...base };
    delete semConta.CLOUDINARY_CLOUD_NAME;
    expect(() => validateEnv(semConta)).toThrow(/CLOUDINARY_CLOUD_NAME/);
    expect(() =>
      validateEnv({ ...base, CLOUDINARY_CLOUD_NAME: 'a/../b' }),
    ).toThrow(/CLOUDINARY_CLOUD_NAME/);
  });

  it('aceita o mínimo e põe PORT 3000 por padrão', () => {
    expect(validateEnv(base)).toMatchObject({ ...base, PORT: 3000 });
  });

  it('mantém as outras variáveis (ex.: SIGHTENGINE_*)', () => {
    expect(validateEnv({ ...base, SIGHTENGINE_USER: 'u' })).toHaveProperty(
      'SIGHTENGINE_USER',
      'u',
    );
  });
});

describe('parseCorsOrigins', () => {
  it('lê a lista separada por vírgula, ignorando espaços', () => {
    expect(parseCorsOrigins('https://a.com, http://localhost:8080 ')).toEqual([
      'https://a.com',
      'http://localhost:8080',
    ]);
  });

  it('sem CORS_ORIGINS, usa as origens de antes (para não quebrar o deploy)', () => {
    expect(parseCorsOrigins(undefined)).toEqual(
      expect.arrayContaining([
        'https://newest-app.vercel.app',
        'http://localhost:8080',
      ]),
    );
  });
});
