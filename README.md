# 📰 Newest

Uma **rede social de publicações**, do banco de dados à tela: cadastro e login, posts com texto e imagens, curtidas, comentários, menções com `@usuario`, notificações, busca de pessoas e perfil com avatar e bio.

🌐 **Acesse:** [newest-app.vercel.app](https://newest-app.vercel.app)

![Tela inicial do Newest](./docs/newest-app.png)

---

## 📁 Como o repositório está organizado

Este é um **monorepo**: o back-end e o front-end vivem no mesmo repositório, cada um na sua pasta, com dependências próprias.

```
Newest/
├── Newest-BackEnd/    # 🧠 Back-end: NestJS + Prisma + PostgreSQL (rotas, regras, autenticação)
├── Newest-FrontEnd/   # 🎨 Front-end: Next.js + React (as telas que o usuário vê)
├── docs/              # 🖼️ Imagens usadas neste README
├── .github/workflows/ # 🤖 CI: lint, testes e build a cada push
└── README.md          # 📍 Você está aqui
```

| Pasta | O que tem |
|---|---|
| [`Newest-BackEnd/`](./Newest-BackEnd) | Módulos de usuário, autenticação, posts, comentários e notificações; schema e migrations do Prisma. Detalhes, variáveis e **todas as rotas** no [README do back](./Newest-BackEnd/README.md) |
| [`Newest-FrontEnd/`](./Newest-FrontEnd) | Páginas (feed, post, perfil, busca, notificações, configurações), componentes e serviços que chamam a API. Detalhes no [README do front](./Newest-FrontEnd/README.md) |

---

## 🔧 Funcionalidades

**Conta e perfil**
- Cadastro e login com JWT (senhas guardadas com hash bcrypt)
- Limite de tentativas no login e no cadastro (5 por minuto por IP)
- Perfil com avatar, bio e lista de posts
- Edição dos dados, troca de senha e exclusão da própria conta
- Busca de usuários

**Publicações**
- Posts com título, texto e imagens (upload para o Cloudinary)
- Imagens verificadas pelo [Sightengine](https://sightengine.com/) antes de publicar (nudez e violência são barradas)
- Editar e apagar os próprios posts e comentários
- Curtir e descurtir, com contador
- Comentários em cada post
- Menções com `@usuario` no post ou no comentário
- Feed, perfis e comentários carregados aos poucos (paginação por cursor)

**Notificações**
- Aviso quando alguém curte, comenta ou menciona você
- Contador de não lidas e "marcar todas como lidas"
- Chegam **na hora**, sem recarregar a página (Server-Sent Events)

---

## 🚀 Tecnologias Utilizadas

| Camada | Tecnologias |
|---|---|
| **Back-end** | [NestJS](https://nestjs.com/) · TypeScript · [Prisma](https://www.prisma.io/) · PostgreSQL · Passport + JWT · Zod (nestjs-zod) · Sightengine |
| **Front-end** | [Next.js](https://nextjs.org/) · React · [Tailwind CSS](https://tailwindcss.com/) · shadcn/ui (Radix) · [TanStack Query](https://tanstack.com/query) · React Hook Form + Zod · Axios · Cloudinary |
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
4. A **API** confere quem é a pessoa, valida os dados com Zod, pede ao **Sightengine** para checar as imagens dos posts, grava no **banco** e cria as notificações de quem foi curtido, comentado ou mencionado.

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
| `Newest-BackEnd` | `npm test` | Unitários (services com o Prisma mockado) e testes de rota com o app inteiro |
| `Newest-BackEnd` | `npm run test:e2e` | API de verdade contra um **banco de desenvolvimento** (se recusa a rodar no de produção) |
| `Newest-FrontEnd` | `npm test` | Vitest + Testing Library: serviços, login, hooks e formulários |

A cada push, o [GitHub Actions](./.github/workflows/ci.yml) roda lint, testes e build das duas pastas (e o e2e, quando o banco de dev está cadastrado nos *secrets*).

---

## ☁️ Deploy

| Parte | Onde | Configuração principal |
|---|---|---|
| **Front** | Vercel | Root Directory `Newest-FrontEnd` · variáveis `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` e `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` |
| **API** | Render | Root Directory `Newest-BackEnd` · build e start em [`render.yaml`](./Newest-BackEnd/render.yaml) |

---

## 👤 Autor

Desenvolvido por **Lucas Assmann**.

---

## 🛡️ Licença

Projeto de portfólio, sem licença de uso definida (todos os direitos reservados).
