import './e2e-env';

import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Testes e2e: o app inteiro contra um banco de verdade (o de dev).
 * Só criam e apagam usuários com email @e2e.test (cada rodada apaga os seus) — o resto do banco não é tocado.
 * Apagar o usuário leva junto (cascade) os posts, comentários, likes e notificações dele.
 */
const DOMAIN = '@e2e.test';
const stamp = Date.now().toString(36);
const ana = {
  name: `ana${stamp}`,
  email: `ana${stamp}${DOMAIN}`,
  password: 'senha123',
};
// A ana modera nesta rodada (antes de o app subir, no beforeAll).
const bia = {
  name: `bia${stamp}`,
  email: `bia${stamp}${DOMAIN}`,
  password: 'senha123',
};
process.env.ADMIN_EMAILS = ana.email;

describe('Newest (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const tokens: Record<string, string> = {};

  // Apaga só os usuários desta rodada: o GitHub Actions e o PC podem rodar
  // ao mesmo tempo no mesmo banco.
  const cleanup = () =>
    prisma.user.deleteMany({
      where: { email: { in: [ana.email, bia.email] } },
    });
  // Sobras de rodadas que caíram no meio (mais de 1 hora atrás).
  const cleanupLeftovers = () =>
    prisma.user.deleteMany({
      where: {
        email: { endsWith: DOMAIN },
        createdAt: { lt: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });

  const api = () => request(app.getHttpServer());
  const as = (who: 'ana' | 'bia') => ({
    get: (url: string) =>
      api().get(url).set('Authorization', `Bearer ${tokens[who]}`),
    post: (url: string) =>
      api().post(url).set('Authorization', `Bearer ${tokens[who]}`),
    patch: (url: string) =>
      api().patch(url).set('Authorization', `Bearer ${tokens[who]}`),
    delete: (url: string) =>
      api().delete(url).set('Authorization', `Bearer ${tokens[who]}`),
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await cleanupLeftovers();
  });

  afterAll(async () => {
    if (prisma) await cleanup();
    if (app) await app.close();
  });

  describe('conta', () => {
    it('GET /health responde sem token', async () => {
      await api().get('/health').expect(200, { status: 'ok' });
    });

    it('cadastra dois usuários (sem devolver a senha)', async () => {
      for (const user of [ana, bia]) {
        const res = await api().post('/user').send(user).expect(201);
        expect(res.body).toMatchObject({ name: user.name });
        expect(res.body).not.toHaveProperty('password');
      }
    });

    it('não deixa cadastrar o mesmo email de novo', async () => {
      const res = await api()
        .post('/user')
        .send({ ...ana, name: `outro${stamp}` });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('senha errada → 401', async () => {
      await api()
        .post('/auth/login')
        .send({ email: ana.email, password: 'errada1' })
        .expect(401);
    });

    it('login devolve o token, que abre as rotas protegidas', async () => {
      for (const [who, user] of [
        ['ana', ana],
        ['bia', bia],
      ] as const) {
        const res = await api()
          .post('/auth/login')
          .send({ email: user.email, password: user.password })
          .expect(200);
        tokens[who] = res.body.accessToken;
      }
      const me = await as('ana').get('/user/me').expect(200);
      expect(me.body).toMatchObject({
        name: ana.name,
        email: ana.email,
        totalPosts: 0,
      });
    });

    it('sem token → 401', async () => {
      await api().get('/posts').expect(401);
    });
  });

  describe('posts e paginação', () => {
    const postIds: string[] = [];
    let commentId = '';

    it('cria 3 posts; corpo inválido → 400', async () => {
      for (const n of [1, 2, 3]) {
        const res = await as('ana')
          .post('/posts')
          .send({ title: `Post ${n}`, content: `Conteúdo ${n}` })
          .expect(201);
        postIds.push(res.body.id);
      }
      await as('ana')
        .post('/posts')
        .send({ title: 'sem conteúdo' })
        .expect(400);
    });

    it('perfil pagina por cursor: 2 + 1, do mais novo para o mais antigo', async () => {
      const page1 = await as('ana').get('/posts/me?limit=2').expect(200);
      expect(page1.body.items.map((p: { title: string }) => p.title)).toEqual([
        'Post 3',
        'Post 2',
      ]);
      expect(page1.body.nextCursor).toEqual(expect.any(String));

      const page2 = await as('ana')
        .get(`/posts/me?limit=2&cursor=${page1.body.nextCursor}`)
        .expect(200);
      expect(page2.body).toEqual({
        items: [expect.objectContaining({ title: 'Post 1' })],
        nextCursor: null,
      });
    });

    it('a outra pessoa vê os mesmos posts em /posts/user/:id', async () => {
      const me = await as('ana').get('/user/me').expect(200);
      const res = await as('bia').get(`/posts/user/${me.body.id}`).expect(200);
      expect(res.body.items).toHaveLength(3);
      expect(me.body.totalPosts).toBe(3);
    });

    it('o post mais novo da ana aparece no feed', async () => {
      const res = await as('bia').get('/posts?limit=50').expect(200);
      expect(res.body.items.map((p: { id: string }) => p.id)).toContain(
        postIds[2],
      );
    });

    it('limite fora do intervalo → 400', async () => {
      await as('ana').get('/posts?limit=0').expect(400);
    });

    describe('interações', () => {
      it('like da bia: contador sobe e a ana é notificada', async () => {
        const res = await as('bia')
          .patch(`/posts/${postIds[2]}/like`)
          .expect(200);
        expect(res.body).toMatchObject({ isLiked: true, likesCount: 1 });

        const post = await as('bia').get(`/posts/${postIds[2]}`).expect(200);
        expect(post.body).toMatchObject({ likes: 1, isLiked: true });
      });

      it('comentário com @menção vira duas notificações (COMMENT e MENTION)', async () => {
        const created = await as('bia')
          .post('/comment')
          .send({ postId: postIds[2], content: `Boa, @${ana.name}!` })
          .expect(201);
        commentId = created.body.id;

        const comments = await as('ana')
          .get(`/comment/post/${postIds[2]}`)
          .expect(200);
        expect(comments.body.items).toEqual([
          expect.objectContaining({
            content: `Boa, @${ana.name}!`,
            author: expect.objectContaining({ name: bia.name }),
          }),
        ]);

        const notes = await as('ana').get('/notification').expect(200);
        const types = notes.body.items
          .map((n: { type: string }) => n.type)
          .sort();
        expect(types).toEqual(['COMMENT', 'LIKE', 'MENTION']);
        expect(
          notes.body.items.every(
            (n: { actor: { name: string } }) => n.actor.name === bia.name,
          ),
        ).toBe(true);
      });

      it('tirar o like apaga a notificação de like', async () => {
        const res = await as('bia')
          .patch(`/posts/${postIds[2]}/like`)
          .expect(200);
        expect(res.body).toMatchObject({ isLiked: false, likesCount: 0 });

        const notes = await as('ana').get('/notification').expect(200);
        expect(
          notes.body.items.map((n: { type: string }) => n.type).sort(),
        ).toEqual(['COMMENT', 'MENTION']);
      });

      it('contador de não lidas e "marcar todas como lidas"', async () => {
        const before = await as('ana')
          .get('/notification/unread-count')
          .expect(200);
        expect(Number(before.text)).toBe(2);

        await as('ana').patch('/notification/mark-all-read').expect(200);

        const after = await as('ana')
          .get('/notification/unread-count')
          .expect(200);
        expect(Number(after.text)).toBe(0);
      });

      it('a ana curte o comentário da bia: contador, isLiked e notificação', async () => {
        const res = await as('ana')
          .patch(`/comment/${commentId}/like`)
          .expect(200);
        expect(res.body).toEqual({ commentId, isLiked: true, likesCount: 1 });

        const paraAna = await as('ana')
          .get(`/comment/post/${postIds[2]}`)
          .expect(200);
        expect(paraAna.body.items[0]).toMatchObject({
          likesCount: 1,
          isLiked: true,
        });
        const paraBia = await as('bia')
          .get(`/comment/post/${postIds[2]}`)
          .expect(200);
        expect(paraBia.body.items[0]).toMatchObject({
          likesCount: 1,
          isLiked: false,
        });

        const notes = await as('bia').get('/notification').expect(200);
        expect(notes.body.items).toEqual([
          expect.objectContaining({ type: 'COMMENT_LIKE' }),
        ]);
      });

      it('descurtir o comentário zera o contador e apaga a notificação', async () => {
        const res = await as('ana')
          .patch(`/comment/${commentId}/like`)
          .expect(200);
        expect(res.body).toEqual({ commentId, isLiked: false, likesCount: 0 });

        const notes = await as('bia').get('/notification').expect(200);
        expect(notes.body.items).toEqual([]);
      });
    });

    describe('editar', () => {
      it('a ana edita o próprio post: muda o texto e fica marcado como editado', async () => {
        const res = await as('ana')
          .patch(`/posts/${postIds[2]}`)
          .send({ title: 'Post 3 (editado)' })
          .expect(200);
        expect(res.body).toMatchObject({
          title: 'Post 3 (editado)',
          content: 'Conteúdo 3',
        });
        expect(res.body.editedAt).toEqual(expect.any(String));
      });

      it('a bia não pode editar o post da ana → 403', async () => {
        await as('bia')
          .patch(`/posts/${postIds[2]}`)
          .send({ title: 'invasão' })
          .expect(403);
      });

      it('a bia edita o próprio comentário', async () => {
        const res = await as('bia')
          .patch(`/comment/${commentId}`)
          .send({ content: 'Comentário corrigido' })
          .expect(200);
        expect(res.body).toMatchObject({ content: 'Comentário corrigido' });
        expect(res.body.editedAt).toEqual(expect.any(String));
      });

      it('a ana não pode editar o comentário da bia → 403', async () => {
        await as('ana')
          .patch(`/comment/${commentId}`)
          .send({ content: 'invasão' })
          .expect(403);
      });
    });

    describe('notificações em tempo real (SSE)', () => {
      it('sem token, o canal não abre (401)', async () => {
        await api().get('/notification/stream').expect(401);
      });

      it('a ana recebe "changed" na hora em que a bia curte o post dela', async () => {
        const server = app.getHttpServer() as Server;
        if (!server.listening) {
          await new Promise<void>((resolve) => server.listen(0, resolve));
        }
        const { port } = server.address() as AddressInfo;
        const abort = new AbortController();

        const res = await fetch(
          `http://127.0.0.1:${port}/notification/stream`,
          {
            headers: { Authorization: `Bearer ${tokens.ana}` },
            signal: abort.signal,
          },
        );
        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toContain('text/event-stream');

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        const received = (async () => {
          let text = '';
          while (!text.includes('event: changed')) {
            const { value, done } = await reader.read();
            if (done) break;
            text += decoder.decode(value);
          }
          return text;
        })();

        await as('bia').patch(`/posts/${postIds[1]}/like`).expect(200);
        const text = await Promise.race([
          received,
          new Promise<string>((_, reject) =>
            setTimeout(() => reject(new Error('o aviso não chegou')), 5000),
          ),
        ]);
        expect(text).toContain('event: changed');

        abort.abort();
        await received.catch(() => undefined);
        // Desfaz a curtida para não mexer nos testes seguintes.
        await as('bia').patch(`/posts/${postIds[1]}/like`).expect(200);
      });
    });

    describe('denúncias e moderação', () => {
      // Outras rodadas podem estar usando o mesmo banco de dev: filtra pelos ids desta.
      type Denuncia = {
        id: string;
        postId: string | null;
        commentId: string | null;
      };
      const minhas = (items: Denuncia[]) =>
        items.filter(
          (r) => r.postId === postIds[1] || r.commentId === commentId,
        );

      it('a bia denuncia um post da ana; de novo → 409', async () => {
        await as('bia')
          .post('/reports')
          .send({ postId: postIds[1], reason: 'SPAM' })
          .expect(201);
        const again = await as('bia')
          .post('/reports')
          .send({ postId: postIds[1], reason: 'OTHER', details: 'de novo' })
          .expect(409);
        expect(again.body.message).toBe('Você já denunciou isto');
      });

      it('ninguém denuncia o próprio conteúdo', async () => {
        await as('ana')
          .post('/reports')
          .send({ postId: postIds[1], reason: 'SPAM' })
          .expect(400);
      });

      it('a ana denuncia o comentário da bia', async () => {
        await as('ana')
          .post('/reports')
          .send({ commentId, reason: 'HARASSMENT' })
          .expect(201);
      });

      it('só quem está em ADMIN_EMAILS vê a fila (e o /user/me diz isso)', async () => {
        await as('bia').get('/admin/reports').expect(403);
        expect((await as('bia').get('/user/me')).body.isAdmin).toBe(false);
        expect((await as('ana').get('/user/me')).body.isAdmin).toBe(true);

        const res = await as('ana').get('/admin/reports').expect(200);
        const fila = minhas(res.body.items);
        expect(fila).toHaveLength(2);
        expect(fila).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              reason: 'SPAM',
              reporter: expect.objectContaining({ name: bia.name }),
              post: expect.objectContaining({ id: postIds[1] }),
            }),
            expect.objectContaining({
              reason: 'HARASSMENT',
              comment: expect.objectContaining({ id: commentId }),
            }),
          ]),
        );
      });

      it('descartar tira da fila e o post continua', async () => {
        const fila = minhas((await as('ana').get('/admin/reports')).body.items);
        const doPost = fila.find((r) => r.postId === postIds[1])!;
        await as('ana')
          .patch(`/admin/reports/${doPost.id}/dismiss`)
          .expect(200);

        const depois = minhas(
          (await as('ana').get('/admin/reports')).body.items,
        );
        expect(depois.map((r) => r.postId)).not.toContain(postIds[1]);
        await as('ana').get(`/posts/${postIds[1]}`).expect(200);
      });

      it('apagar pela moderação some com o comentário e com a denúncia', async () => {
        const fila = minhas((await as('ana').get('/admin/reports')).body.items);
        const doComentario = fila.find((r) => r.commentId === commentId)!;
        await as('ana')
          .delete(`/admin/reports/${doComentario.id}/content`)
          .expect(200);

        await as('ana').get(`/comment/${commentId}`).expect(404);
        expect(
          minhas((await as('ana').get('/admin/reports')).body.items),
        ).toEqual([]);
      });
    });

    describe('apagar', () => {
      it('a bia não pode apagar o post da ana → 403', async () => {
        await as('bia').delete(`/posts/${postIds[0]}`).expect(403);
      });

      it('a ana apaga o próprio post e ele some', async () => {
        await as('ana').delete(`/posts/${postIds[0]}`).expect(200);
        await as('ana').get(`/posts/${postIds[0]}`).expect(404);
        const me = await as('ana').get('/user/me').expect(200);
        expect(me.body.totalPosts).toBe(2);
      });
    });
  });

  describe('senha e exclusão da conta', () => {
    const novaSenha = 'senha456';
    const com = (token: string) => ({
      get: (url: string) =>
        api().get(url).set('Authorization', `Bearer ${token}`),
      patch: (url: string) =>
        api().patch(url).set('Authorization', `Bearer ${token}`),
      delete: (url: string) =>
        api().delete(url).set('Authorization', `Bearer ${token}`),
    });
    let outroAparelho: string;
    let tokenNovo: string;
    let postIdVivo: string;

    it('a ana tem um post para a bia curtir', async () => {
      const res = await as('ana')
        .post('/posts')
        .send({ title: 'fica', content: 'post que sobrevive' })
        .expect(201);
      postIdVivo = res.body.id;
    });

    it('a bia entra num segundo aparelho', async () => {
      const res = await api()
        .post('/auth/login')
        .send({ email: bia.email, password: bia.password })
        .expect(200);
      outroAparelho = res.body.accessToken;
    });

    it('trocar a senha devolve token novo e derruba os logins antigos', async () => {
      const res = await as('bia')
        .patch('/user/me/password')
        .send({ currentPassword: bia.password, newPassword: novaSenha })
        .expect(200);
      tokenNovo = res.body.accessToken;
      expect(tokenNovo).toEqual(expect.any(String));

      await as('bia').get('/user/me').expect(401); // token de antes da troca
      await com(outroAparelho).get('/user/me').expect(401);
      await com(tokenNovo).get('/user/me').expect(200);
    });

    it('senha nova com mais de 72 caracteres → 400', async () => {
      await com(tokenNovo)
        .patch('/user/me/password')
        .send({ currentPassword: novaSenha, newPassword: 'a'.repeat(73) })
        .expect(400);
    });

    it('excluir a conta pede a senha: errada ou faltando → 400, nada apagado', async () => {
      await com(tokenNovo)
        .delete('/user/me')
        .send({ password: 'errada1' })
        .expect(400);
      await com(tokenNovo).delete('/user/me').expect(400);
      expect(await prisma.user.count({ where: { email: bia.email } })).toBe(1);
    });

    it('com a senha certa a conta some, e o token para de valer', async () => {
      // A bia curte um post da ana antes de sair: o contador tem que voltar.
      await com(tokenNovo).patch(`/posts/${postIdVivo}/like`).expect(200);
      const antes = await as('ana').get(`/posts/${postIdVivo}`).expect(200);

      await com(tokenNovo)
        .delete('/user/me')
        .send({ password: novaSenha })
        .expect(200);
      expect(await prisma.user.count({ where: { email: bia.email } })).toBe(0);
      await com(tokenNovo).get('/posts').expect(401);

      const depois = await as('ana').get(`/posts/${postIdVivo}`).expect(200);
      expect(antes.body.likes).toBe(1);
      expect(depois.body.likes).toBe(0);
    });
  });
});
