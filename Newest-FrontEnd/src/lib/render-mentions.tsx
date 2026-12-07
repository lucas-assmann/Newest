import { MentionHoverCard } from "@/components/user-hover-card"
import { MENTION_SPLIT } from "./username"

/** Texto com as @menções virando link para o perfil (com o cartão ao passar o mouse). */
export function renderContentWithMentions(content: string) {
  const parts = content.split(MENTION_SPLIT)
  return parts.map((part, i) =>
    part.startsWith("@") ? (
      <MentionHoverCard key={i} name={part.slice(1)} />
    ) : (
      <span key={i}>{part}</span>
    )
  )
}
