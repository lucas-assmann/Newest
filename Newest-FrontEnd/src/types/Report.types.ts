export type ReportReason = "SPAM" | "HARASSMENT" | "INAPPROPRIATE" | "OTHER";

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "SPAM", label: "Spam ou propaganda" },
  { value: "HARASSMENT", label: "Assédio ou ofensa" },
  { value: "INAPPROPRIATE", label: "Conteúdo impróprio" },
  { value: "OTHER", label: "Outro motivo" },
];

type Author = { id: string; name: string; avatar: string | null };

/** Item da fila de moderação (GET /admin/reports). */
export interface ReportDTO {
  id: string;
  reason: ReportReason;
  details: string | null;
  createdAt: string;
  postId: string | null;
  commentId: string | null;
  reporter: { id: string; name: string };
  post: { id: string; title: string; content: string; images: string[]; author: Author } | null;
  comment: { id: string; content: string; postId: string; author: Author } | null;
}
