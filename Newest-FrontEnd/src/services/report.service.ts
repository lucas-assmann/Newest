import { cursorParams } from "@/lib/pagination";
import type { Page } from "@/types/Page.types";
import type { ReportDTO, ReportReason } from "@/types/Report.types";
import { api } from "./api";

export type ReportTarget = { postId: string } | { commentId: string };

/** Denuncia um post ou comentário (uma vez por item). */
export const createReport = async (
  target: ReportTarget,
  reason: ReportReason,
  details?: string,
): Promise<{ message: string }> => {
  const { data } = await api.post("/reports", { ...target, reason, details: details || undefined });
  return data;
};

/** Moderação (só admin): fila de denúncias em aberto. */
export const getOpenReports = async (cursor?: string): Promise<Page<ReportDTO>> => {
  const { data } = await api.get<Page<ReportDTO>>("/admin/reports", cursorParams(cursor));
  return data;
};

export const dismissReport = async (id: string) => {
  const { data } = await api.patch(`/admin/reports/${id}/dismiss`);
  return data;
};

/** Apaga o post ou comentário denunciado. */
export const removeReportedContent = async (id: string) => {
  const { data } = await api.delete(`/admin/reports/${id}/content`);
  return data;
};
