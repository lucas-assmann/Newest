"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { useCurrentUser } from "@/hooks/useCurrentUser"
import { getAvatarUrl } from "@/lib/avatar"
import { formatPostCount } from "@/lib/format"
import { queryKeys } from "@/lib/query-keys"
import { cn } from "@/lib/utils"
import { getUserById, searchUsers } from "@/services/user.service"
import type { PublicUser, SearchedUser } from "@/types/user.types"

/** O próprio perfil abre em /profile; o dos outros, em /user/:id. */
export function profileHref(userId: string, currentUserId?: string) {
  return userId === currentUserId ? "/profile" : `/user/${userId}`
}

/** Mês e ano de entrada: "novembro de 2026". */
function joinedAt(date: string) {
  return new Date(date).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
}

// Abre depois de meio segundo parado em cima (como no X) e fecha logo ao sair.
const OPEN_DELAY = 500
const CLOSE_DELAY = 150

type ProfileData = Pick<PublicUser, "id" | "name" | "avatar" | "bio" | "totalPosts"> &
  Partial<Pick<PublicUser, "createdAt">>

function ProfilePreview({ user, href }: { user: ProfileData | undefined; href: string }) {
  if (!user) {
    return (
      <div className="animate-pulse space-y-3" aria-label="Carregando perfil">
        <div className="size-14 rounded-full bg-neutral-800" />
        <div className="h-4 w-32 rounded bg-neutral-800" />
        <div className="h-3 w-full rounded bg-neutral-800" />
        <div className="h-3 w-2/3 rounded bg-neutral-800" />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <Link href={href} className="block w-fit cursor-pointer" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element -- avatar do Cloudinary */}
        <img
          src={getAvatarUrl(user.avatar)}
          alt=""
          className="size-14 rounded-full object-cover"
        />
      </Link>
      <Link
        href={href}
        className="block w-fit cursor-pointer text-base font-bold hover:underline"
        onClick={(e) => e.stopPropagation()}
      >
        {user.name}
      </Link>
      {user.bio && <p className="text-sm leading-relaxed text-neutral-300">{user.bio}</p>}
      <p className="text-sm text-neutral-400">
        <span className="font-semibold text-neutral-50">{formatPostCount(user.totalPosts)}</span>
        {user.createdAt && <> · entrou em {joinedAt(user.createdAt)}</>}
      </p>
      <Link
        href={href}
        onClick={(e) => e.stopPropagation()}
        className="flex h-9 w-full cursor-pointer items-center justify-center rounded-full bg-neutral-50 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-200"
      >
        Ver perfil
      </Link>
    </div>
  )
}

type Props = {
  userId: string
  children: React.ReactNode
  className?: string
  /** Rótulo para leitores de tela quando o conteúdo é só o avatar. */
  label?: string
}

/**
 * Nome ou avatar de alguém: leva ao perfil no clique e, com o mouse parado
 * em cima, mostra um cartão com o perfil (avatar, bio, posts, data de entrada).
 */
export default function UserHoverCard({ userId, children, className, label }: Props) {
  const [open, setOpen] = useState(false)
  const { data: me } = useCurrentUser()
  const href = profileHref(userId, me?.id)

  const { data: user } = useQuery({
    queryKey: queryKeys.user(userId),
    queryFn: () => getUserById(userId),
    enabled: open,
    staleTime: 60_000,
  })

  return (
    <HoverCard openDelay={OPEN_DELAY} closeDelay={CLOSE_DELAY} open={open} onOpenChange={setOpen}>
      <HoverCardTrigger asChild>
        <Link
          href={href}
          aria-label={label}
          // O post inteiro também é clicável: aqui o clique é só do perfil.
          onClick={(e) => e.stopPropagation()}
          className={cn("cursor-pointer", className)}
        >
          {children}
        </Link>
      </HoverCardTrigger>
      <HoverCardContent onClick={(e) => e.stopPropagation()}>
        <ProfilePreview user={user} href={href} />
      </HoverCardContent>
    </HoverCard>
  )
}

/** Acha a conta de um @nome (a busca é por trecho; aqui vale só o nome exato). */
async function findByName(name: string): Promise<SearchedUser | null> {
  const results = await searchUsers(name)
  return results.find((u) => u.name.toLowerCase() === name.toLowerCase()) ?? null
}

/** @menção no texto: mesmo cartão e mesmo clique do nome, achando a conta pelo nome. */
export function MentionHoverCard({ name }: { name: string }) {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: me } = useCurrentUser()
  const mentionKey = ["mention", name.toLowerCase()] as const

  const { data: found, isFetched } = useQuery({
    queryKey: mentionKey,
    queryFn: () => findByName(name),
    enabled: open,
    staleTime: 60_000,
  })

  const goToProfile = async (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation()
    const user = found ?? (await queryClient.fetchQuery({ queryKey: mentionKey, queryFn: () => findByName(name) }))
    if (user) router.push(profileHref(user.id, me?.id))
  }

  return (
    <HoverCard openDelay={OPEN_DELAY} closeDelay={CLOSE_DELAY} open={open} onOpenChange={setOpen}>
      <HoverCardTrigger asChild>
        <span
          role="link"
          tabIndex={0}
          onClick={goToProfile}
          onKeyDown={(e) => e.key === "Enter" && goToProfile(e)}
          className="cursor-pointer rounded bg-neutral-700 px-1 font-bold text-white hover:bg-neutral-600"
        >
          @{name}
        </span>
      </HoverCardTrigger>
      <HoverCardContent onClick={(e) => e.stopPropagation()}>
        {isFetched && !found ? (
          <p className="text-sm text-neutral-400">Nenhuma conta com o nome @{name}.</p>
        ) : (
          <ProfilePreview user={found ?? undefined} href={found ? profileHref(found.id, me?.id) : "#"} />
        )}
      </HoverCardContent>
    </HoverCard>
  )
}
