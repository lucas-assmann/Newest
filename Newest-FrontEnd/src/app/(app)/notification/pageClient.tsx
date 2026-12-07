"use client"

import { AtSign, Bell, Heart, MessageCircle } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import ArticlePost from "@/components/article-post"
import { LoadMore } from "@/components/load-more"
import UserHoverCard from "@/components/user-hover-card"
import { useNotifications } from "@/hooks/useNotification"
import { getAvatarUrl } from "@/lib/avatar"
import { formatDate } from "@/lib/format"
import { groupByPeriod, notificationText } from "@/lib/notifications"
import { cn } from "@/lib/utils"
import type { NotificationDTO, NotificationType } from "@/services/notification.service"

const ICONS: Record<NotificationType, { icon: typeof Heart; bg: string }> = {
  LIKE: { icon: Heart, bg: "bg-red-500" },
  COMMENT: { icon: MessageCircle, bg: "bg-blue-500" },
  MENTION: { icon: AtSign, bg: "bg-purple-500" },
  COMMENT_LIKE: { icon: Heart, bg: "bg-pink-500" },
}

function NotificationRow({ notification, isNew }: { notification: NotificationDTO; isNew: boolean }) {
  const router = useRouter()
  const { icon: Icon, bg } = ICONS[notification.type] ?? ICONS.COMMENT
  const { actor, post } = notification
  const postHref = post ? `/post/${post.id}` : undefined

  return (
    <li
      onClick={() => postHref && router.push(postHref)}
      className={cn(
        "relative flex items-start gap-3 px-4 py-3.5 transition-colors",
        postHref && "cursor-pointer hover:bg-neutral-800/40",
        isNew && "bg-neutral-800/60",
      )}
    >
      {isNew && (
        <span className="absolute left-1.5 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-blue-400">
          <span className="sr-only">Nova</span>
        </span>
      )}

      <div className="relative shrink-0">
        <UserHoverCard userId={actor.id} label={`Perfil de ${actor.name}`} className="block rounded-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- avatar do Cloudinary */}
          <img src={getAvatarUrl(actor.avatar)} alt="" className="size-10 rounded-full object-cover" />
        </UserHoverCard>
        <span className={cn("absolute -bottom-1 -right-1 rounded-full p-0.5 ring-2 ring-neutral-900", bg)}>
          <Icon className="size-3 text-white" aria-hidden />
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug">
          <UserHoverCard userId={actor.id} className="font-semibold hover:underline">
            {actor.name}
          </UserHoverCard>{" "}
          <span className="text-neutral-300">{notificationText(notification.type)}</span>
        </p>
        {post && postHref && (
          <Link
            href={postHref}
            onClick={(e) => e.stopPropagation()}
            className="mt-0.5 block truncate text-sm text-neutral-400 hover:text-neutral-200"
          >
            {post.title}
          </Link>
        )}
      </div>

      <time dateTime={notification.createdAt} className="shrink-0 pt-0.5 text-xs text-neutral-500">
        {formatDate(notification.createdAt)}
      </time>
    </li>
  )
}

function LoadingRows() {
  return (
    <ul aria-label="Carregando notificações" className="divide-y divide-neutral-800">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex animate-pulse items-start gap-3 px-4 py-3.5">
          <div className="size-10 shrink-0 rounded-full bg-neutral-800" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-3.5 w-1/2 rounded bg-neutral-800" />
            <div className="h-3 w-1/3 rounded bg-neutral-800" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function NotificationClient() {
  const { notifications, readAll, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useNotifications()

  // O que estava sem ler continua destacado enquanto a tela está aberta,
  // mesmo depois de marcado como lido (inclusive o que chega na hora).
  const [newIds, setNewIds] = useState<Set<string>>(() => new Set())
  const unseen = notifications.filter((n) => !n.read && !newIds.has(n.id))
  if (unseen.length > 0) {
    // Ajuste de estado durante o render (padrão do React para "lembrar" o que veio da lista).
    setNewIds(new Set([...newIds, ...unseen.map((n) => n.id)]))
  }

  // Abrir a tela marca tudo como lido na API (e de novo se chegar algo com ela aberta).
  const hasUnread = notifications.some((n) => !n.read)
  useEffect(() => {
    if (hasUnread) readAll()
  }, [hasUnread, readAll])

  const groups = useMemo(() => groupByPeriod(notifications), [notifications])
  const newCount = newIds.size

  return (
    <ArticlePost className="space-y-0">
      <header className="sticky top-0 z-10 flex items-baseline gap-3 border-b border-neutral-800 bg-neutral-900/95 px-4 py-3 backdrop-blur">
        <h1 className="text-2xl font-medium">Notificações</h1>
        {newCount > 0 && (
          <span className="text-sm text-neutral-400">
            {newCount === 1 ? "1 nova" : `${newCount} novas`}
          </span>
        )}
      </header>

      {isLoading && <LoadingRows />}

      {isError && !isLoading && (
        <p className="px-4 py-16 text-center text-sm text-neutral-400">
          Não foi possível carregar as notificações. Recarregue a página para tentar de novo.
        </p>
      )}

      {!isLoading && !isError && notifications.length === 0 && (
        <div className="flex flex-col items-center gap-2 px-6 py-20 text-center">
          <Bell className="mb-2 size-9 text-neutral-500" aria-hidden />
          <p className="font-medium">Nada por aqui ainda</p>
          <p className="max-w-xs text-sm text-neutral-400">
            Quando alguém curtir, comentar ou mencionar você, aparece aqui.
          </p>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.period} aria-label={group.period}>
          <h2 className="px-4 pb-1 pt-5 text-sm font-semibold text-neutral-400">{group.period}</h2>
          <ul className="divide-y divide-neutral-800/70">
            {group.items.map((n) => (
              <NotificationRow key={n.id} notification={n} isNew={newIds.has(n.id)} />
            ))}
          </ul>
        </section>
      ))}

      <LoadMore hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage} onLoadMore={fetchNextPage} />
    </ArticlePost>
  )
}
