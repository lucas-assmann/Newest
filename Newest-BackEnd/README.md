# 🧠 Newest — Back-end (API)

API REST da rede social **Newest**, feita com **NestJS**, **Prisma** e **PostgreSQL**. Cuida do cadastro e do login, dos posts, curtidas, comentários, menções, notificações em tempo real, da moderação das imagens e das denúncias.

🌐 No ar em `https://newest-backend-e6e5.onrender.com` (confira com `GET /health`).

> Visão geral do projeto, prints e como rodar o front: [README principal](../README.md).

---

## 🚀 Tecnologias

| Para quê | O que é usado |
|---|---|
| Framework | [NestJS 11](https://nestjs.com/) · TypeScript |
| Banco | PostgreSQL ([Neon](https://neon.tech/) em produção) · [Prisma 7](https://www.prisma.io/) com `@prisma/adapter-pg` |
| Autenticação | Passport + JWT · senhas com hash bcrypt |
| Validação | [Zod](https://zod.dev/) via `nestjs-zod` (corpo, parâmetros e variáveis de ambiente) |
| Proteção | `@nestjs/throttler`: limite de tentativas no login e no cadastro, limite geral por conta e limite de escrita |
| Moderação | [Sightengine](https://sightengine.com/): barra nudez e violência nas imagens dos posts e nos avatares |
| Testes | Jest · `jest-mock-extended` (Prisma mockado) · Supertest (e2e) |

---

## 📁 Estrutura

```
Newest-BackEnd/
├── prisma/
│   ├── schema.prisma        # Tabelas: User, Post, Like, Comment, CommentLike, Notification, Report
│   └── migrations/          # Histórico das mudanças no banco
├── src/
│   ├── main.ts              # Sobe a API
│   ├── app.setup.ts         # CORS, validação com Zod e proxy (usado também nos testes)
│   ├── app.module.ts        # Junta os módulos e os limites de requisições
│   ├── auth/                # Login, JWT, guarda global e rotas públicas (@Public)
│   ├── user/                # Cadastro, perfil, troca de senha, busca
│   ├── posts/               # Posts e curtidas
│   ├── moderation/          # Moderação das imagens (posts e avatar) no Sightengine
│   ├── comment/             # Comentários
│   ├── notification/        # Notificações de curtida, comentário e menção
│   ├── reports/             # Denúncias e moderação (ADMIN_EMAILS)
│   ├── common/              # Paginação, limites de requisições e validação das URLs do Cloudinary
│   ├── config/              # Validação das variáveis de ambiente
│   ├── prisma/              # Conexão com o banco
│   └── test-utils/          # Mock do Prisma e ambiente dos testes
├── test/                    # Testes e2e (app inteiro contra um banco de verdade)
└── render.yaml              # Deploy no Render
```

Cada módulo segue o padrão do Nest: `*.controller.ts` (rotas), `*.service.ts` (regras), `dto/` (formato dos dados, em Zod) e os testes `*.spec.ts` ao lado.

---

## ⚙️ Variáveis de ambiente

Copie o [`.env.example`](./.env.example) para `.env` e preencha. A API **nem sobe** se faltar uma variável obrigatória (a lista é conferida em [`src/config/env.ts`](./src/config/env.ts)).

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `DATABASE_URL` | ✅ | Conexão com o PostgreSQL |
| `JWT_SECRET` | ✅ | Chave que assina os tokens de login (**mínimo 32 caracteres**) |
| `CLOUDINARY_CLOUD_NAME` | ✅ | Conta do Cloudinary (a mesma do front). Só imagens dessa conta são aceitas |
| `PORT` | | Porta da API (padrão `3000`) |
| `ADMIN_EMAILS` | | E-mails de quem modera as denúncias, separados por vírgula. Ninguém cadastra nem troca para esses e-mails: crie a conta antes de incluí-la aqui |
| `CORS_ORIGINS` | | Endereços do front liberados, separados por vírgula (padrão: `localhost:8080` e o site na Vercel) |
| `SIGHTENGINE_USER` · `SIGHTENGINE_SECRET` | | Moderação das imagens. **Sem elas, posts com imagem são recusados** |
| `AUTH_RATE_LIMIT` | | Tentativas de login/cadastro por IP (padrão `5`) |
| `AUTH_RATE_TTL_SECONDS` | | Janela desse limite, em segundos (padrão `60`) |
| `USER_RATE_LIMIT` | | Requisições por minuto de cada conta logada, em qualquer rota (padrão `120`) |
| `WRITE_RATE_LIMIT` | | Criar/editar post ou comentário e trocar avatar, por minuto, por conta (padrão `10`) |

As imagens não passam pela API: o front envia direto ao **Cloudinary** e a API só recebe a URL, que precisa começar com `https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/image/upload/`. Links de outros sites ou de outras contas do Cloudinary são recusados.

> 💡 **Use um banco só para desenvolver.** Guarde a URL dele em `.env.development.local` (fora do git). É de lá que os testes e2e leem o banco, e eles se recusam a rodar se a URL for a mesma do `.env`.

---

## 📦 Como rodar

```bash
npm install
cp .env.example .env          # e preencha
npx prisma migrate deploy     # cria as tabelas no banco
npm run start:dev             # http://localhost:3000 (recarrega ao salvar)
```

Para conferir se está no ar: `GET http://localhost:3000/health`.

| Script | O que faz |
|---|---|
| `npm run start:dev` | Sobe a API recarregando a cada alteração |
| `npm run build` · `npm run start:prod` | Gera o `dist/` e roda a versão de produção |
| `npm run lint` | ESLint (corrige o que der sozinho) |
| `npm test` | Testes unitários e de rotas |
| `npm run test:cov` | Os mesmos testes, com relatório de cobertura |
| `npm run test:e2e` | Testes e2e no banco de desenvolvimento |

---

## 🧭 Rotas da API

O token leva uma marca da senha atual: trocar a senha (ou apagar a conta) faz os tokens antigos pararem de valer (`401`).

Todas as rotas exigem o cabeçalho `Authorization: Bearer <token>`, **menos as marcadas com 🌐**. O token vem do `POST /auth/login`.

**Autenticação e usuários**

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/health` 🌐 | Confere se a API está no ar |
| `POST` | `/auth/login` 🌐 ⏱️ | Login com e-mail e senha; devolve `{ "accessToken": "..." }` |
| `POST` | `/user` 🌐 ⏱️ | Cadastro |
| `GET` | `/user/me` | Dados de quem está logado |
| `PATCH` | `/user/me` ✍️ | Edita nome, e-mail, bio e avatar |
| `PATCH` | `/user/me/password` | Troca a senha (pede a atual). Derruba os logins dos outros aparelhos e devolve um `accessToken` novo |
| `DELETE` | `/user/me` | Exclui a própria conta. Pede `{ "password": "..." }` no corpo |
| `GET` | `/user/search?q=` | Busca pessoas pelo nome |
| `GET` | `/user/:id` | Perfil de uma pessoa |

⏱️ = limite de tentativas por IP (padrão: 5 por minuto). Passou disso, a resposta é `429`.

Além disso, **toda rota com token** tem um limite por conta (padrão 120 por minuto), e as marcadas com ✍️ têm um limite de escrita mais apertado (padrão 10 por minuto). Esses dois contam pela conta, não pelo IP.

**Posts**

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/posts` 📄 | Feed com os posts de todo mundo |
| `GET` | `/posts/me` 📄 | Meus posts |
| `GET` | `/posts/user/:userId` 📄 | Posts de uma pessoa |
| `GET` | `/posts/:id` | Um post |
| `POST` | `/posts` ✍️ | Cria um post (as imagens passam pela moderação) |
| `PATCH` | `/posts/:id` ✍️ | Edita um post (só o autor) |
| `PATCH` | `/posts/:postId/like` | Curte ou descurte |
| `DELETE` | `/posts/:id` | Apaga um post (só o autor) |

**Comentários e notificações**

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/comment/post/:postId` 📄 | Comentários de um post |
| `GET` | `/comment/:id` | Um comentário |
| `POST` | `/comment` ✍️ | Comenta num post |
| `PATCH` | `/comment/:id` ✍️ | Edita um comentário (só o autor) |
| `PATCH` | `/comment/:id/like` | Curte ou descurte um comentário (avisa o autor) |
| `DELETE` | `/comment/:id` | Apaga um comentário (só o autor) |
| `GET` | `/notification` 📄 | Minhas notificações |
| `GET` | `/notification/unread-count` | Quantas não li |
| `PATCH` | `/notification/mark-all-read` | Marca todas como lidas |
| `GET` | `/notification/stream` | **Tempo real** (Server-Sent Events): manda `changed` quando as notificações da conta mudam, e `ping` a cada 25 s. O token vai no cabeçalho `Authorization` (não na URL) |

**Denúncias e moderação**

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/reports` ✍️ | Denuncia um post **ou** comentário de outra pessoa: `{ postId ou commentId, reason, details? }`. Motivos: `SPAM`, `HARASSMENT`, `INAPPROPRIATE`, `OTHER` (com `details`). Uma vez por item |
| `GET` | `/admin/reports` 🛡️ 📄 | Denúncias em aberto, com o conteúdo e quem denunciou |
| `PATCH` | `/admin/reports/:id/dismiss` 🛡️ | Descarta a denúncia (o conteúdo fica) |
| `DELETE` | `/admin/reports/:id/content` 🛡️ | Apaga o post ou comentário denunciado |

🛡️ = só para quem está em `ADMIN_EMAILS` (senão, `403`). O `GET /user/me` devolve `isAdmin` para o front saber.

📄 = **paginada por cursor.** Aceita `?limit=` (1 a 50, padrão 20) e `?cursor=`, e responde assim:

```json
{ "items": [ ... ], "nextCursor": "id-do-último-item-ou-null" }
```

Para pedir a próxima página, repita a chamada com `?cursor=<nextCursor>`. Quando `nextCursor` vier `null`, acabou.

Os erros de validação voltam com status `400` e a mensagem de cada campo (em português). Erros do banco viram `409` (registro repetido) ou `404` (registro que não existe mais), não `500`.

---

## 🧪 Testes

| Tipo | Comando | O que cobre |
|---|---|---|
| **Unitários** | `npm test` | Regras de cada service com o Prisma mockado; validação das variáveis de ambiente; paginação |
| **Rotas** | `npm test` | [`src/app.routes.spec.ts`](./src/app.routes.spec.ts) sobe o app inteiro com o Prisma mockado e confere rotas públicas, token e validação; [`src/common/rate-limit.spec.ts`](./src/common/rate-limit.spec.ts) confere os limites de requisições |
| **e2e** | `npm run test:e2e` | O app de verdade contra um banco de verdade. Usa `E2E_DATABASE_URL` ou o `.env.development.local`, e só cria/apaga usuários `@e2e.test` |

> ⚠️ Os testes e2e têm uma trava: **se o banco for o mesmo do `.env` (produção), nada roda.**

No GitHub, o [CI](../.github/workflows/ci.yml) roda lint, testes, build e e2e a cada push.

---

## ☁️ Deploy (Render)

A configuração está em [`render.yaml`](./render.yaml): o Render instala, gera o Prisma Client, faz o build e roda `npm run start:prod`. No painel, o **Root Directory** é `Newest-BackEnd`, e as variáveis da tabela acima são preenchidas lá.

As migrations **não rodam sozinhas** no deploy. Quando houver uma nova, aplique com `npx prisma migrate deploy` apontando para o banco de produção.
