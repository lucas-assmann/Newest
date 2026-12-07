# 🎨 Newest — Front-end

As telas da rede social **Newest**, feitas com **Next.js** e **React**: página inicial, cadastro e login, feed, post, perfil, busca, notificações, moderação e configurações.

🌐 [newest-app.vercel.app](https://newest-app.vercel.app)

> Visão geral do projeto, prints e como rodar a API: [README principal](../README.md).

---

## 🚀 Tecnologias

| Para quê | O que é usado |
|---|---|
| Framework | [Next.js 16](https://nextjs.org/) (App Router) · React 19 · TypeScript |
| Visual | [Tailwind CSS 4](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/) (Radix) · ícones Lucide · avisos com Sonner |
| Fontes | Geist no app; Bricolage Grotesque no logotipo e no título da página inicial (via `next/font`) |
| Dados da API | [TanStack Query](https://tanstack.com/query) · Axios |
| Formulários | React Hook Form + [Zod](https://zod.dev/) |
| Imagens | Upload direto para o [Cloudinary](https://cloudinary.com/) |
| Testes | [Vitest 3](https://vitest.dev/) · Testing Library · jsdom |

---

## 📁 Estrutura

```
Newest-FrontEnd/src/
├── app/
│   ├── page.tsx           # Página inicial para visitantes (o que é o Newest, criar conta ou entrar)
│   ├── (auth)/            # login, register
│   └── (app)/             # Telas de quem está logado (protegidas pelo AuthGuard)
│       ├── home/          #   feed
│       ├── post/[id]/     #   um post com os comentários
│       ├── profile/       #   meu perfil
│       ├── user/[id]/     #   perfil de outra pessoa
│       ├── search/        #   busca de pessoas
│       ├── notification/  #   notificações, agrupadas por período
│       ├── moderacao/     #   denúncias em aberto (só para quem modera)
│       ├── settings/      #   dados da conta, senha e exclusão
│       └── update/        #   novidades da versão
├── components/            # Post, comentários, diálogos de criar/editar post e de denúncia, sidebar...
│   ├── landing/           # Página inicial, com a prévia de um post e de uma notificação
│   ├── user-hover-card/   # Cartão de perfil ao passar o mouse (nomes, avatares e @menções)
│   └── ui/                # Componentes base do shadcn/ui
├── services/              # Chamadas à API (api.ts configura o Axios e o token)
├── hooks/                 # Hooks do React Query (posts, comentários, curtida, upload...)
├── contexts/              # AuthContext: quem está logado
├── guard/                 # AuthGuard: manda para o login quem não tem token
├── schemas/               # Validação dos formulários (Zod)
├── lib/                   # Chaves do React Query, paginação, menções, formatação
├── types/                 # Tipos das respostas da API
├── provider/              # ReactQueryProvider
└── test-utils/            # render() com os providers, para os testes
```

**Como o login funciona:** o token JWT fica no `localStorage`. O [`services/api.ts`](./src/services/api.ts) coloca o token em toda chamada e, se a API responder `401` (token vencido), limpa a sessão e volta para o login.

**Notificações em tempo real:** o [`useNotificationStream`](./src/hooks/useNotificationStream.ts) mantém aberto o canal `GET /notification/stream` da API (lido com `fetch`, para mandar o token no cabeçalho) e atualiza a lista e o contador quando chega um aviso. Se cair, reconecta sozinho; a busca a cada 60 s fica de reserva.

**Listas paginadas:** feed, perfis, comentários e notificações carregam 20 itens por vez, com um botão de "carregar mais" (React Query `useInfiniteQuery` + o `nextCursor` da API).

**Cartão de perfil:** o [`UserHoverCard`](./src/components/user-hover-card/index.tsx) transforma nome e avatar em link para o perfil e, com o mouse parado meio segundo em cima, abre um cartão (HoverCard do Radix) com os dados de `GET /user/:id`. O perfil só é buscado quando o cartão abre e fica em cache por um minuto. Nas `@menções`, a conta é achada pelo nome com a busca de usuários.

---

## ⚙️ Variáveis de ambiente

Copie o [`.env.example`](./.env.example) para `.env.local` e preencha.

| Variável | Para que serve |
|---|---|
| `NEXT_PUBLIC_API_URL` | Endereço da API. Local: `http://localhost:3000` |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Nome da conta no Cloudinary |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Upload preset **unsigned** do Cloudinary (padrão: `newest`) |

> Tudo que começa com `NEXT_PUBLIC_` vai parar no navegador. Não coloque segredos aqui.

---

## 📦 Como rodar

Com a [API](../Newest-BackEnd) já no ar:

```bash
npm install
cp .env.example .env.local    # e preencha
npm run dev                   # http://localhost:8080
```

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento na porta **8080** |
| `npm run build` · `npm start` | Build de produção e servidor |
| `npm run lint` | ESLint |
| `npm test` | Roda os testes uma vez |
| `npm run test:watch` | Testes rodando a cada alteração |

> A porta é 8080 porque a API usa a 3000, e o CORS da API só libera os endereços configurados.

---

## 🧪 Testes

Os testes ficam ao lado do código (`*.test.ts` / `*.test.tsx`) e cobrem:

- **Serviços:** as chamadas à API e o tratamento do `401`
- **Login:** `AuthContext` e `AuthGuard`
- **Hooks:** curtida otimista, upload de imagem e notificações em tempo real
- **Telas:** página inicial, notificações, cartão de perfil, páginas de erro
- **Regras:** schemas dos formulários, paginação, menções, agrupamento das notificações e formatação

Para testar um componente com React Query, use o `render` de [`src/test-utils/render.tsx`](./src/test-utils/render.tsx), que já vem com os providers.

No GitHub, o [CI](../.github/workflows/ci.yml) roda lint, TypeScript (`tsc --noEmit`), testes e build a cada push.

---

## ☁️ Deploy (Vercel)

Na Vercel, o **Root Directory** é `Newest-FrontEnd` e as três variáveis da tabela acima são cadastradas no projeto, com `NEXT_PUBLIC_API_URL` apontando para a API no Render.
