import './test-utils/test-env';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { JwtStrategy } from './auth/jwt/jwt.strategy';
import { PrismaService } from './prisma/prisma.service';
import { createPrismaMock, PrismaMock } from './test-utils/prisma-mock';

/**
 * Sobe o app inteiro (módulos, guard global, validação) com o Prisma falso
 * e testa as rotas como o front chamaria.
 */
describe('rotas da API', () => {
  let app: INestApplication;
  let prisma: PrismaMock;

  beforeAll(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    // Aqui o foco são as rotas: a conferência da conta e da marca da senha
    // no token tem testes próprios (auth.spec e e2e).
    jest
      .spyOn(app.get(JwtStrategy), 'validate')
      .mockImplementation((payload) => Promise.resolve({ id: payload.sub }));
  });

  afterAll(() => app.close());

  async function login() {
    prisma.user.findMany.mockResolvedValueOnce([
      {
        id: 'u1',
        email: 'ana@a.com',
        password: await bcrypt.hash('senha123', 4),
      },
    ] as any);
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana@a.com', password: 'senha123' });
    return res.body.accessToken as string;
  }

  describe('rotas públicas', () => {
    it('GET /health responde sem token', async () => {
      await request(app.getHttpServer())
        .get('/health')
        .expect(200, { status: 'ok' });
    });

    it('POST /user (cadastro) não exige token', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 'u1', name: 'ana' } as any);

      await request(app.getHttpServer())
        .post('/user')
        .send({ name: 'ana', email: 'ana@a.com', password: '123456' })
        .expect(201);
    });
  });

  describe('login', () => {
    it('corpo inválido → 400', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'não é email' })
        .expect(400);
    });

    it('usuário inexistente → 401', async () => {
      prisma.user.findMany.mockResolvedValueOnce([]);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'x@x.com', password: 'qualquer' })
        .expect(401);
    });

    it('devolve accessToken (grafia certa) que funciona nas rotas protegidas', async () => {
      const token = await login();
      expect(token).toEqual(expect.any(String));

      prisma.post.count.mockResolvedValue(0);
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u1' } as any);

      const res = await request(app.getHttpServer())
        .get('/user/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(prisma.user.findUnique).toHaveBeenLastCalledWith(
        expect.objectContaining({ where: { id: 'u1' } }),
      );
      expect(res.body.id).toBe('u1');
    });
  });

  describe('guard global', () => {
    it.each([
      ['get', '/posts'],
      ['get', '/user/me'],
      ['get', '/notification'],
      ['post', '/comment'],
    ] as const)('%s %s sem token → 401', async (method, url) => {
      await request(app.getHttpServer())[method](url).expect(401);
    });
  });

  describe('rotas removidas', () => {
    it.each([
      ['get', '/'],
      ['get', '/user'],
      ['get', '/user/u1/posts'],
      ['post', '/user/avatar'],
      ['get', '/uploads/avatars/x.jpg'],
    ] as const)('%s %s → 404', async (method, url) => {
      const token = await login();
      await request(app.getHttpServer())
        [method](url)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });
  });

  describe('edição', () => {
    it.each([
      ['/posts/p1', {}],
      ['/posts/p1', { title: 'x'.repeat(101) }],
      ['/comment/c1', { content: '' }],
    ])('PATCH %s com corpo inválido → 400', async (url, body) => {
      const token = await login();
      await request(app.getHttpServer())
        .patch(url)
        .set('Authorization', `Bearer ${token}`)
        .send(body)
        .expect(400);
    });

    it.each(['/posts/p1', '/comment/c1'])(
      'PATCH %s sem token → 401',
      async (url) => {
        await request(app.getHttpServer())
          .patch(url)
          .send({ content: 'x' })
          .expect(401);
      },
    );
  });

  describe('paginação por cursor', () => {
    const lists = [
      ['/posts', () => prisma.post.findMany],
      ['/posts/me', () => prisma.post.findMany],
      ['/posts/user/u2', () => prisma.post.findMany],
      ['/comment/post/p1', () => prisma.comment.findMany],
      ['/notification', () => prisma.notification.findMany],
    ] as const;

    it.each(lists)(
      'GET %s?cursor=&limit= devolve { items, nextCursor }',
      async (url, findMany) => {
        const token = await login();
        findMany().mockClear();
        findMany().mockResolvedValueOnce([]);

        const res = await request(app.getHttpServer())
          .get(`${url}?cursor=abc&limit=5`)
          .set('Authorization', `Bearer ${token}`)
          .expect(200);

        expect(res.body).toEqual({ items: [], nextCursor: null });
        expect(findMany()).toHaveBeenCalledWith(
          expect.objectContaining({
            take: 6,
            skip: 1,
            cursor: { id: 'abc' },
          }),
        );
      },
    );

    it.each(lists)('GET %s?limit=999 → 400', async (url) => {
      const token = await login();
      await request(app.getHttpServer())
        .get(`${url}?limit=999`)
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
    });
  });

  describe('erros do banco', () => {
    it('cadastro repetido ao mesmo tempo (P2002) → 409, não 500', async () => {
      prisma.user.findFirst.mockResolvedValueOnce(null);
      prisma.user.findUnique.mockResolvedValueOnce(null);
      prisma.user.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'teste',
        }),
      );
      const res = await request(app.getHttpServer())
        .post('/user')
        .send({ name: 'ana', email: 'ana@a.com', password: '123456' })
        .expect(409);
      expect(res.body.message).toBe('Esse registro já existe');
    });
  });

  describe('cabeçalhos de segurança', () => {
    it('não diz que é Express e manda os cabeçalhos do helmet', async () => {
      const res = await request(app.getHttpServer()).get('/health').expect(200);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['strict-transport-security']).toBeDefined();
    });

    it('o CORS continua liberando o front', async () => {
      const res = await request(app.getHttpServer())
        .get('/health')
        .set('Origin', 'http://localhost:8080')
        .expect(200);
      expect(res.headers['access-control-allow-origin']).toBe(
        'http://localhost:8080',
      );
    });
  });

  describe('moderação (admin)', () => {
    it.each([
      ['get', '/admin/reports'],
      ['patch', '/admin/reports/r1/dismiss'],
      ['delete', '/admin/reports/r1/content'],
    ] as const)('%s %s de quem não é admin → 403', async (method, url) => {
      const token = await login();
      // O AdminGuard confere o e-mail da conta (não está em ADMIN_EMAILS).
      prisma.user.findUnique.mockResolvedValueOnce({
        email: 'comum@a.com',
      } as any);
      const res = await request(app.getHttpServer())
        [method](url)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      expect(res.body.message).toBe('Só a moderação pode acessar');
    });

    it('admin vê a fila de denúncias', async () => {
      const token = await login();
      prisma.user.findUnique.mockResolvedValueOnce({
        email: 'Admin@Newest.test',
      } as any);
      prisma.report.findMany.mockResolvedValueOnce([]);
      const res = await request(app.getHttpServer())
        .get('/admin/reports')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body).toEqual({ items: [], nextCursor: null });
    });

    it('denúncia com corpo inválido → 400', async () => {
      const token = await login();
      await request(app.getHttpServer())
        .post('/reports')
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'SPAM' })
        .expect(400);
    });
  });
});
