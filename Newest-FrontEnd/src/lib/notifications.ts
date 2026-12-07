import type { NotificationType } from "@/services/notification.service";

const TEXTS: Record<NotificationType, string> = {
  LIKE: "curtiu seu post",
  COMMENT: "comentou no seu post",
  MENTION: "mencionou você",
  COMMENT_LIKE: "curtiu seu comentário",
};

export function notificationText(type: NotificationType): string {
  return TEXTS[type] ?? "interagiu com você";
}

export type NotificationPeriod = "Hoje" | "Ontem" | "Nos últimos 7 dias" | "Mais antigas";

/** Em que período do calendário (no fuso de quem vê) a data cai. */
export function notificationPeriod(date: string | Date, now: Date = new Date()): NotificationPeriod {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(new Date(date))) / 86_400_000);
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  if (days < 7) return "Nos últimos 7 dias";
  return "Mais antigas";
}

/** Agrupa a lista (já em ordem, da mais nova para a mais antiga) por período, sem grupos vazios. */
export function groupByPeriod<T extends { createdAt: string }>(
  items: T[],
  now: Date = new Date(),
): { period: NotificationPeriod; items: T[] }[] {
  const groups: { period: NotificationPeriod; items: T[] }[] = [];
  for (const item of items) {
    const period = notificationPeriod(item.createdAt, now);
    const last = groups[groups.length - 1];
    if (last?.period === period) last.items.push(item);
    else groups.push({ period, items: [item] });
  }
  return groups;
}
