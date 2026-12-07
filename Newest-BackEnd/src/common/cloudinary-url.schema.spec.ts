import { cloudinaryUrl } from './cloudinary-url.schema';

describe('cloudinaryUrl', () => {
  const schema = cloudinaryUrl('Imagem inválida');
  const original = process.env.CLOUDINARY_CLOUD_NAME;

  beforeEach(() => {
    process.env.CLOUDINARY_CLOUD_NAME = 'newest';
  });
  afterAll(() => {
    process.env.CLOUDINARY_CLOUD_NAME = original;
  });

  it('aceita imagem da conta do Newest', () => {
    expect(
      schema.safeParse(
        'https://res.cloudinary.com/newest/image/upload/v1/foto.jpg',
      ).success,
    ).toBe(true);
  });

  it.each([
    [
      'outra conta do Cloudinary',
      'https://res.cloudinary.com/outra/image/upload/v1/x.jpg',
    ],
    [
      'conta com nome parecido',
      'https://res.cloudinary.com/newest-falso/image/upload/x.jpg',
    ],
    [
      'vídeo ou outro tipo',
      'https://res.cloudinary.com/newest/video/upload/x.mp4',
    ],
    ['http sem s', 'http://res.cloudinary.com/newest/image/upload/x.jpg'],
    ['outro site', 'https://site-qualquer.com/newest/image/upload/x.jpg'],
    ['javascript:', 'javascript:alert(1)'],
    [
      'outra conta escondida com ..',
      'https://res.cloudinary.com/newest/image/upload/../../outra/image/upload/x.jpg',
    ],
    [
      'outra conta escondida com %2e%2e',
      'https://res.cloudinary.com/newest/image/upload/%2e%2e/%2e%2e/outra/image/upload/x.jpg',
    ],
    [
      'outra conta escondida com barra invertida',
      'https://res.cloudinary.com/newest/image/upload/..\\..\\outra/image/upload/x.jpg',
    ],
  ])('recusa %s', (_, url) => {
    const result = schema.safeParse(url);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Imagem inválida');
  });

  it('recusa tudo se a conta não estiver configurada', () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    expect(
      schema.safeParse(
        'https://res.cloudinary.com/newest/image/upload/v1/foto.jpg',
      ).success,
    ).toBe(false);
  });
});
