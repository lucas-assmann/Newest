import { MENTION_SPLIT } from "./username"

export function renderContentWithMentions(content: string) {
  const parts = content.split(MENTION_SPLIT)
  return parts.map((part, i) =>
    part.startsWith('@') ? (
      <span key={i} className="bg-neutral-700 text-white font-bold rounded px-1">
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}