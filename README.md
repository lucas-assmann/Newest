# 📰 Newest

Uma **rede social de publicações**, do banco de dados à tela: cadastro e login, posts com texto e imagens, curtidas, comentários, menções com `@usuario`, notificações em tempo real, busca de pessoas, perfil com avatar e bio, e denúncias com uma tela de moderação.

🌐 **Acesse:** [newest-app.vercel.app](https://newest-app.vercel.app)

> O site no ar usa um banco de demonstração, com contas e posts fictícios criados para o portfólio. Crie uma conta para testar.

![Página inicial do Newest](./docs/newest-app.png)

| Cartão de perfil ao passar o mouse | Notificações |
|---|---|
| ![Cartão de perfil aberto sobre o feed](./docs/cartao-de-perfil.png) | ![Página de notificações agrupada por período](./docs/notificacoes.png) |

---

## 📁 Como o repositório está organizado

Este é um **monorepo**: o back-end e o front-end vivem no mesmo repositório, cada um na sua pasta, com dependências próprias.

```
Newest/
├── Newest-BackEnd/    # 🧠 Back-end: NestJS + Prisma + PostgreSQL (rotas, regras, autenticação)
├── Newest-FrontEnd/   # 🎨 Front-end: Next.js + React (as telas que o usuário vê)
├── docs/              # 🖼️ Prints usados neste README
├── .github/workflows/ # 🤖 CI: lint, testes e build a cada push
└── README.md          # 📍 Você está aqui
```

| Pasta | O que tem |
|---|---|
| [`Newest-BackEnd/`](./Newest-BackEnd) | Módulos de usuário, autenticação, posts, comentários, notificações, moderação de imagens e denúncias; schema e migrations do Prisma. Detalhes, variáveis e **todas as rotas** no [README do back](./Newest-BackEnd/README.md) |
| [`Newest-FrontEnd/`](./Newest-FrontEnd) | Páginas (início, feed, post, perfil, busca, notificações, moderação, configurações), componentes e serviços que chamam a API. Detalhes no [README do front](./Newest-FrontEnd/README.md) |

---

## 🔧 Funcionalidades

**Conta e perfil**
- Cadastro e login com JWT (senhas guardadas com hash bcrypt)
- Limites de requisições: tentativas de login e cadastro por IP, uso geral e escrita por conta
- Perfil com avatar, bio e lista de posts
- **Cartão de perfil ao passar o mouse**, como no X: em nomes, avatares e `@menções`, mostra avatar, bio, número de posts e data de entrada
- Edição dos dados, troca de senha (derruba os logins de outros aparelhos) e exclusão da própria conta
- Busca de pessoas

**Publicações**
- Posts com título (até 100 caracteres), texto (até 500) e até 3 imagens, enviadas para o Cloudinary
- Imagens dos posts e avatares verificados pelo [Sightengine](https://sightengine.com/) antes de publicar (nudez e violência são barradas)
- Editar e apagar os próprios posts e comentários
- Curtir posts e comentários, com contador
- Comentários de até 300 caracteres
- Menções com `@usuario` no post ou no comentário, com sugestões enquanto digita
- Feed, perfis, comentários e notificações carregados aos poucos (paginação por cursor)

**Notificações**
- Aviso quando alguém curte seu post ou comentário, comenta ou menciona você
- Chegam **na hora**, sem recarregar a página (Server-Sent Events), com contador de não lidas no menu
- Página agrupada por período (Hoje, Ontem, Nos últimos 7 dias, Mais antigas); cada aviso leva ao post
- Abrir a página marca tudo como lido, mas o que era novo continua destacado enquanto ela está aberta

**Denúncias e moderação**
- Qualquer pessoa denuncia um post ou comentário de outra (spam, assédio, conteúdo impróprio ou outro motivo)
- Quem modera (e-mails em `ADMIN_EMAILS`) vê as denúncias numa tela própria e descarta a denúncia ou apaga o conteúdo

---

## 🚀 Tecnologias Utilizadas

| Camada | Tecnologias |
|---|---|
| **Back-end** | [NestJS 11](https://nestjs.com/) · TypeScript · [Prisma 7](https://www.prisma.io/) · PostgreSQL · Passport + JWT · Zod (nestjs-zod) · Sightengine |
| **Front-end** | [Next.js 16](https://nextjs.org/) · React 19 · [Tailwind CSS 4](https://tailwindcss.com/) · shadcn/ui (Radix) · [TanStack Query](https://tanstack.com/query) · React Hook Form + Zod · Axios · Cloudinary |
| **Testes** | Jest + Supertest (back) · [Vitest](https://vitest.dev/) + Testing Library (front) · GitHub Actions |
| **Hospedagem** | [Vercel](https://vercel.com/) (front) · [Render](https://render.com/) (API) · [Neon](https://neon.tech/) (banco) |

---

## 🏗️ Como as partes conversam

```
  Navegador
     │  abre o site
     ▼
┌──────────────────┐  HTTPS + token JWT  ┌──────────────────┐       SQL       ┌──────────────┐
│ FrontEnd (Next)  │ ──────────────────▶ │  BackEnd (Nest)  │ ──────────────▶ │  PostgreSQL  │
│      Vercel      │ ◀────────────────── │      Render      │ ◀────────────── │     Neon     │
└──────────────────┘    respostas JSON   └──────────────────┘                 └──────────────┘
         │                                        │
         │ envia as imagens                       │ manda a URL da imagem
         ▼                                        ▼
┌──────────────────┐                     ┌──────────────────┐
│    Cloudinary    │                     │   Sightengine    │
│  (guarda a foto) │                     │   (moderação)    │
└──────────────────┘                     └──────────────────┘
```

1. O **front** mostra as telas e guarda o token de login.
2. As imagens vão **direto do navegador para o Cloudinary**; a API recebe só o endereço da imagem.
3. A cada ação, o front chama a **API** mandando o token no cabeçalho `Authorization`.
4. A **API** confere quem é a pessoa, valida os dados com Zod, pede ao **Sightengine** para checar as imagens, grava no **banco** e cria as notificações de quem foi curtido, comentado ou mencionado.
5. As notificações novas chegam ao front por um canal aberto (`GET /notification/stream`, Server-Sent Events), sem recarregar a página.

---

## 📦 Instalação e Execução (local)

### Pré-requisitos

- [Node.js 22](https://nodejs.org/) (é o que o CI usa)
- Um banco [PostgreSQL](https://www.postgresql.org/): na sua máquina ou um gratuito no [Neon](https://neon.tech/). **Use um banco só para desenvolver**, nunca o de produção
- Conta no [Cloudinary](https://cloudinary.com/) (imagens) e no [Sightengine](https://sightengine.com/) (moderação)

### Passo a passo

1. **Clone o repositório:**

```bash
git clone https://github.com/lucas-assmann/Newest.git
cd Newest
```

2. **Suba a API** (em um terminal):

```bash
cd Newest-BackEnd
npm install
cp .env.example .env        # e preencha (tabela abaixo)
npx prisma migrate deploy   # cria as tabelas
npm run start:dev           # http://localhost:3000
```

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | Conexão com o PostgreSQL |
| `JWT_SECRET` | Chave que assina os tokens de login |
| `CLOUDINARY_CLOUD_NAME` | Conta do Cloudinary (a mesma do front); só imagens dela são aceitas |
| `SIGHTENGINE_USER` · `SIGHTENGINE_SECRET` | Moderação das imagens dos posts (sem elas, posts com imagem são recusados) |
| `CORS_ORIGINS` | Endereços do front liberados (padrão inclui `http://localhost:8080`) |
| `PORT` | Porta da API (padrão `3000`) |

A lista completa, com o limite de tentativas, está no [README do back](./Newest-BackEnd/README.md).

3. **Suba o front** (em outro terminal):

```bash
cd Newest-FrontEnd
npm install
cp .env.example .env.local  # e preencha (tabela abaixo)
npm run dev                 # http://localhost:8080
```

| Variável | Para que serve |
|---|---|
| `NEXT_PUBLIC_API_URL` | Endereço da API (`http://localhost:3000`) |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Conta no Cloudinary |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Upload preset *unsigned* (padrão `newest`) |

4. **Acesse no navegador:**

```
http://localhost:8080
```

⚠️ **Observação:** a API só aceita chamadas dos endereços liberados no CORS (variável `CORS_ORIGINS`). Em desenvolvimento, use `http://localhost:8080`.

---

## 🧪 Testes

Cada pasta tem os seus testes. Rode de dentro dela:

| Onde | Comando | O que roda |
|---|---|---|
| `Newest-BackEnd` | `npm test` | Unitários (services com o Prisma mockado), testes de rota com o app inteiro e dos limites de requisições (230 testes) |
| `Newest-BackEnd` | `npm run test:e2e` | API de verdade contra um **banco de desenvolvimento** (se recusa a rodar no de produção) |
| `Newest-FrontEnd` | `npm test` | Vitest + Testing Library: serviços, login, hooks, formulários e telas (100 testes) |

A cada push, o [GitHub Actions](./.github/workflows/ci.yml) roda lint, testes e build das duas pastas (e o e2e, quando o banco de dev está cadastrado nos *secrets*).

---

## ☁️ Deploy

| Parte | Onde | Configuração principal |
|---|---|---|
| **Front** | Vercel | Root Directory `Newest-FrontEnd` · variáveis `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` e `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` |
| **API** | Render | Root Directory `Newest-BackEnd` · build e start em [`render.yaml`](./Newest-BackEnd/render.yaml) |
| **Banco** | Neon | As migrations não rodam no deploy: aplique com `npx prisma migrate deploy` apontando para o banco de produção |

Um push na `main` publica o front na Vercel e a API no Render automaticamente.

---

## 👤 Autor

Desenvolvido por **Lucas Assmann**.

---

## 🛡️ Licença

Projeto de portfólio, sem licença de uso definida (todos os direitos reservados).
