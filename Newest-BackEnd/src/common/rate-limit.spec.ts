import '../test-utils/test-env-rate-limit';

import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { passwordStamp } from '../auth/jwt/password-stamp';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock, PrismaMock } from '../test-utils/prisma-mock';

/**
 * Limites de requisições. Aqui são baixos para o teste ser rápido:
 * login/cadastro 2 por IP, 3 por conta (geral) e 2 de escrita por conta
 * (no app de verdade: 5, 120 e 10 por minuto).
 */
describe('limites de requisições', () => {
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
  });

  afterAll(async () => {
    await app.close();
  });

  const login = (ip: string) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: 'ana@a.com', password: 'errada1' });

  it('login: depois de 2 tentativas do mesmo IP, a 3ª dá 429 com mensagem em português', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await login('10.0.0.1').expect(401);
    await login('10.0.0.1').expect(401);
    const res = await login('10.0.0.1').expect(429);

    expect(res.body.message).toBe(
      'Muitas tentativas. Aguarde um minuto e tente de novo.',
    );
  });

  it('o bloqueio é por IP: outra pessoa (outro IP) continua conseguindo', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await login('10.0.0.2').expect(401);
  });

  it('cadastro também é limitado', async () => {
    const signup = () =>
      request(app.getHttpServer())
        .post('/user')
        .set('X-Forwarded-For', '10.0.0.3')
        .send({ name: 'x' }); // inválido de propósito: 400, sem gravar nada

    await signup().expect(400);
    await signup().expect(400);
    await signup().expect(429);
  });

  it('as outras rotas não têm esse limite', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .get('/health')
        .set('X-Forwarded-For', '10.0.0.1')
        .expect(200);
    }
  });

  // ---- Limites por conta (geral e escrita) ----
  // Token válido: a conta existe e a marca da senha confere.
  const bearer = (userId: string) => {
    prisma.user.findUnique.mockResolvedValue({ password: 'hash' } as any);
    const pwd = passwordStamp('hash');
    return `Bearer ${app.get(JwtService).sign({ sub: userId, pwd })}`;
  };

  const unread = (userId: string, ip = '10.1.0.1') =>
    request(app.getHttpServer())
      .get('/notification/unread-count')
      .set('Authorization', bearer(userId))
      .set('X-Forwarded-For', ip);

  // Corpo inválido de propósito: 400, sem gravar nada (o limite conta antes).
  const comment = (userId: string) =>
    request(app.getHttpServer())
      .post('/comment')
      .set('Authorization', bearer(userId))
      .send({});

  it('geral: a mesma conta passa do limite e leva 429, com mensagem própria', async () => {
    prisma.notification.count.mockResolvedValue(0);
    await unread('geral').expect(200);
    await unread('geral').expect(200);
    await unread('geral').expect(200);
    const res = await unread('geral').expect(429);
    expect(res.body.message).toBe(
      'Muitas ações seguidas. Aguarde um minuto e tente de novo.',
    );
  });

  it('geral: é por conta, então trocar o IP (X-Forwarded-For) não ajuda', async () => {
    prisma.notification.count.mockResolvedValue(0);
    for (const ip of ['1.1.1.1', '2.2.2.2', '3.3.3.3']) {
      await unread('troca-ip', ip).expect(200);
    }
    await unread('troca-ip', '4.4.4.4').expect(429);
  });

  it('geral: outra conta não é afetada pelo bloqueio de alguém', async () => {
    prisma.notification.count.mockResolvedValue(0);
    await unread('outra-conta').expect(200);
  });

  it('escrita: comentar tem limite próprio, menor que o geral', async () => {
    await comment('escreve').expect(400);
    await comment('escreve').expect(400);
    await comment('escreve').expect(429);
  });

  it('escrita: o limite é da conta, somando todas as rotas que gravam', async () => {
    await comment('varias-rotas').expect(400);
    await request(app.getHttpServer())
      .post('/posts')
      .set('Authorization', bearer('varias-rotas'))
      .send({})
      .expect(400); // esgotou a escrita (2), mesmo em rotas diferentes
    await request(app.getHttpServer())
      .post('/reports')
      .set('Authorization', bearer('varias-rotas'))
      .send({})
      .expect(429);
  });

  it('geral: o limite é da conta, somando todas as rotas', async () => {
    prisma.notification.count.mockResolvedValue(0);
    await unread('geral-rotas').expect(200);
    await unread('geral-rotas').expect(200);
    await comment('geral-rotas').expect(400); // 3 de 3 no geral
    await unread('geral-rotas').expect(429);
  });

  it('escrita: ler continua liberado para quem bateu o limite de escrita', async () => {
    prisma.notification.count.mockResolvedValue(0);
    await comment('le-depois').expect(400);
    await comment('le-depois').expect(400); // esgotou a escrita (2)
    await unread('le-depois').expect(200); // ler ainda pode (geral: 3 de 3)
    await comment('le-depois').expect(429); // escrever, não
  });
});
