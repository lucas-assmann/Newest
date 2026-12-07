import { AtSign, Heart, ImagePlus, MessageCircle } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

// Prévia montada com conteúdo de verdade do Newest (contas e post do banco de demonstração).
const CLOUDINARY = "https://res.cloudinary.com/dpkbuefjr/image/upload"
const PREVIEW = {
  author: { name: "diego_rocha", avatar: `${CLOUDINARY}/v1796678475/rd04bdtwqoruylxyuhme.png` },
  title: "Valeu acordar às 5h",
  content:
    "Subida de duas horas no escuro, vento gelado e nenhuma certeza de que ia abrir o tempo. Abriu.",
  image: `${CLOUDINARY}/c_fill,w_720,h_400,q_auto,f_auto/v1796678492/vd8foi4hqkyh17pfntex.jpg`,
  likes: 8,
  comments: 3,
  comment: {
    name: "bia_andrade",
    avatar: `${CLOUDINARY}/v1796678473/tklvcpfhln2z6xsl4v0b.png`,
    text: "Essa luz... parece pintura.",
  },
  notification: {
    name: "camila_nunes",
    avatar: `${CLOUDINARY}/v1796678477/lf04rlkbjchwuxjx70et.png`,
  },
}

const FEATURES = [
  {
    icon: ImagePlus,
    color: "text-neutral-200",
    title: "Publique com imagens",
    text: "Um título, até 500 caracteres e até três fotos. As imagens passam por uma verificação automática antes de aparecer.",
  },
  {
    icon: AtSign,
    color: "text-purple-400",
    title: "Converse e marque pessoas",
    text: "Comente, curta comentários e chame alguém para a conversa com @nome.",
  },
  {
    icon: MessageCircle,
    color: "text-blue-400",
    title: "Saiba na hora",
    text: "Curtidas, comentários e menções chegam como notificação no momento em que acontecem, sem recarregar a página.",
  },
]

/* eslint-disable @next/next/no-img-element -- imagens do Cloudinary, já otimizadas na URL */
function ProductPreview() {
  const { author, comment, notification } = PREVIEW
  return (
    <div className="relative mx-auto w-full max-w-md pt-16 sm:pt-0 lg:mx-0" aria-hidden>
      <div className="landing-toast absolute right-2 top-0 z-10 sm:-top-6 flex items-center gap-3 rounded-2xl border border-neutral-700 bg-neutral-800 py-2.5 pl-2.5 pr-4 shadow-2xl shadow-black/50 sm:-right-8">
        <div className="relative shrink-0">
          <img src={notification.avatar} alt="" className="size-9 rounded-full" />
          <span className="absolute -bottom-1 -right-1 rounded-full bg-blue-500 p-0.5 ring-2 ring-neutral-800">
            <MessageCircle className="size-2.5 text-white" />
          </span>
        </div>
        <p className="text-sm">
          <span className="font-semibold">{notification.name}</span>{" "}
          <span className="text-neutral-300">comentou no seu post</span>
        </p>
      </div>

      <article className="rounded-3xl border border-neutral-800 bg-neutral-900 p-5 shadow-2xl shadow-black/40">
        <header className="flex items-center gap-3">
          <img src={author.avatar} alt="" className="size-10 rounded-full" />
          <div>
            <p className="text-sm font-bold">{author.name}</p>
            <p className="text-xs text-neutral-500">Há 2 horas</p>
          </div>
        </header>
        <h3 className="mt-4 text-lg font-semibold">{PREVIEW.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-neutral-300">{PREVIEW.content}</p>
        <img
          src={PREVIEW.image}
          alt=""
          width={720}
          height={400}
          className="mt-4 aspect-[9/5] w-full rounded-2xl object-cover"
        />
        <div className="mt-4 flex gap-2 text-sm">
          <span className="flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1.5 text-red-400">
            <Heart className="size-4 fill-current" /> {PREVIEW.likes}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-neutral-800 px-3 py-1.5 text-neutral-300">
            <MessageCircle className="size-4" /> {PREVIEW.comments}
          </span>
        </div>
        <div className="mt-4 flex gap-3 rounded-2xl bg-neutral-800/60 p-3">
          <img src={comment.avatar} alt="" className="size-8 rounded-full" />
          <div className="text-sm">
            <p className="font-semibold">{comment.name}</p>
            <p className="text-neutral-300">{comment.text}</p>
          </div>
        </div>
      </article>
    </div>
  )
}
/* eslint-enable @next/next/no-img-element */

/** Página inicial (visitante): o que é o Newest e os caminhos para criar conta ou entrar. */
export default function Landing({ displayFont }: { displayFont?: string }) {
  return (
    <div className="min-h-dvh bg-neutral-900 text-neutral-50">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className={cn(displayFont, "text-2xl font-bold tracking-tight")}>
          Newest
        </Link>
        <Link
          href="/login"
          className="rounded-full px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-800 hover:text-white"
        >
          Entrar
        </Link>
      </nav>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-16 px-6 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div className="max-w-xl">
            <h1
              className={cn(
                displayFont,
                "text-[clamp(2.75rem,6.5vw,5rem)] font-semibold leading-[0.98] tracking-[-0.035em]",
              )}
            >
              Escreva. Alguém vai responder.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-neutral-400">
              O Newest é uma rede de publicações. Você posta, as pessoas comentam e marcam umas às
              outras, e cada resposta chega na hora.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="flex h-12 items-center justify-center rounded-full bg-neutral-50 px-7 font-semibold text-neutral-900 transition-colors hover:bg-neutral-200"
              >
                Criar conta
              </Link>
              <Link
                href="/login"
                className="flex h-12 items-center justify-center rounded-full border border-neutral-700 px-7 font-semibold transition-colors hover:border-neutral-500 hover:bg-neutral-800"
              >
                Entrar
              </Link>
            </div>
          </div>

          <ProductPreview />
        </section>

        <section className="border-t border-neutral-800">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-3">
            {FEATURES.map(({ icon: Icon, color, title, text }) => (
              <div key={title}>
                <Icon className={cn("size-6", color)} aria-hidden />
                <h2 className="mt-4 font-semibold">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-400">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-800">
        <p className="mx-auto max-w-6xl px-6 py-8 text-sm text-neutral-500">
          Projeto de portfólio.{" "}
          <a
            href="https://github.com/lucas-assmann/Newest"
            target="_blank"
            rel="noreferrer"
            className="text-neutral-300 underline-offset-4 hover:underline"
          >
            O código está no GitHub
          </a>
          .
        </p>
      </footer>
    </div>
  )
}
