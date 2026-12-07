"use client"

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Loader2, ShieldAlert } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { LoadMore } from "@/components/load-more"
import { Button } from "@/components/ui/button"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { useCurrentUser } from "@/hooks/useCurrentUser"
import { getErrorMessage } from "@/lib/errors"
import { formatDate } from "@/lib/format"
import { cursorPagination, pageItems } from "@/lib/pagination"
import { queryKeys } from "@/lib/query-keys"
import { dismissReport, getOpenReports, removeReportedContent } from "@/services/report.service"
import { REPORT_REASONS, type ReportDTO } from "@/types/Report.types"

const reasonLabel = (value: ReportDTO["reason"]) =>
  REPORT_REASONS.find((r) => r.value === value)?.label ?? value

/** Fila de denúncias em aberto. Só para quem modera (a API também confere). */
export default function ModerationClient() {
  const { data: me, isLoading: meLoading } = useCurrentUser()
  const queryClient = useQueryClient()

  const reports = useInfiniteQuery({
    queryKey: queryKeys.reports,
    queryFn: ({ pageParam }) => getOpenReports(pageParam),
    enabled: !!me?.isAdmin,
    ...cursorPagination,
  })

  const done = (message: string) => {
    toast.success(message)
    queryClient.invalidateQueries({ queryKey: queryKeys.reports })
    // O conteúdo apagado some do feed, perfis e comentários.
    queryClient.invalidateQueries({ queryKey: queryKeys.posts.all })
    queryClient.invalidateQueries({ queryKey: ["comments"] })
  }
  const fail = (error: unknown) => toast.error(getErrorMessage(error, "Não foi possível concluir."))

  const dismiss = useMutation({
    mutationFn: dismissReport,
    onSuccess: () => done("Denúncia descartada"),
    onError: fail,
  })
  const remove = useMutation({
    mutationFn: removeReportedContent,
    onSuccess: ({ message }: { message: string }) => done(message),
    onError: fail,
  })

  if (meLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!me?.isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-3 p-6 text-center">
        <ShieldAlert className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Esta página é só para a moderação.</p>
        <Button asChild variant="outline">
          <Link href="/home">Voltar para o início</Link>
        </Button>
      </div>
    )
  }

  const items = pageItems(reports.data)
  const busy = dismiss.isPending || remove.isPending

  return (
    <div className="w-full max-w-2xl mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldAlert className="h-6 w-6" /> Moderação
        </h1>
        <SidebarTrigger className="md:hidden" />
      </div>

      {reports.isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-12">Nenhuma denúncia em aberto. 🎉</p>
      ) : (
        <ul className="space-y-3">
          {items.map((report) => {
            const target = report.post ?? report.comment
            const href = report.post ? `/post/${report.post.id}` : `/post/${report.comment?.postId}`
            return (
              <li key={report.id} className="bg-card border border-border rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold">{reasonLabel(report.reason)}</p>
                    <p className="text-xs text-muted-foreground">
                      {report.post ? "Post" : "Comentário"} denunciado por {report.reporter.name} ·{" "}
                      {formatDate(report.createdAt)}
                    </p>
                  </div>
                  <Link href={href} className="text-xs underline text-muted-foreground">
                    Abrir
                  </Link>
                </div>

                {report.details && <p className="text-sm italic">“{report.details}”</p>}

                {target && (
                  <blockquote className="border-l-2 border-border pl-3 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{target.author.name}:</span>{" "}
                    {report.post && <strong>{report.post.title} — </strong>}
                    {target.content}
                  </blockquote>
                )}

                <div className="flex gap-2 justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => dismiss.mutate(report.id)}
                    className="cursor-pointer"
                  >
                    Descartar
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={() => remove.mutate(report.id)}
                    className="cursor-pointer"
                  >
                    Apagar {report.post ? "post" : "comentário"}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <LoadMore
        hasNextPage={!!reports.hasNextPage}
        isFetchingNextPage={reports.isFetchingNextPage}
        onLoadMore={() => reports.fetchNextPage()}
      />
    </div>
  )
}
