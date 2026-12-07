"use client"

import { useMutation } from "@tanstack/react-query"
import { Flag } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { DialogNoCloseButton } from "@/components/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { getErrorMessage } from "@/lib/errors"
import { createReport, type ReportTarget } from "@/services/report.service"
import { REPORT_REASONS, type ReportReason } from "@/types/Report.types"

interface ReportDialogProps {
  open: boolean
  onClose: () => void
  target: ReportTarget
  /** "post" ou "comentário", para o título. */
  what: string
}

/** Diálogo de denúncia: escolhe o motivo e, se for "outro", conta qual. */
export function ReportDialog({ open, onClose, target, what }: ReportDialogProps) {
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState("")
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setReason(null)
    setDetails("")
    setError(null)
    onClose()
  }

  const mutation = useMutation({
    mutationFn: () => createReport(target, reason!, details.trim()),
    onSuccess: ({ message }) => {
      toast.success(message)
      close()
    },
    onError: (err) => setError(getErrorMessage(err, "Não foi possível enviar a denúncia.")),
  })

  const submit = () => {
    if (!reason) return setError("Escolha um motivo")
    if (reason === "OTHER" && !details.trim()) return setError("Conte o motivo da denúncia")
    setError(null)
    mutation.mutate()
  }

  return (
    <DialogNoCloseButton
      open={open}
      onClose={close}
      title={`Denunciar ${what}`}
      description="A moderação vai analisar. Quem escreveu não fica sabendo quem denunciou."
      icon={<Flag className="h-6 w-6 text-destructive" />}
      textButton="Enviar denúncia"
      onSubmit={submit}
      disabled={mutation.isPending}
    >
      <fieldset className="space-y-2" onClick={(e) => e.stopPropagation()}>
        <legend className="text-sm font-medium mb-2">Qual o problema?</legend>
        {REPORT_REASONS.map(({ value, label }) => (
          <label key={value} className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="report-reason"
              value={value}
              checked={reason === value}
              onChange={() => {
                setReason(value)
                setError(null)
              }}
            />
            {label}
          </label>
        ))}
      </fieldset>

      {reason === "OTHER" && (
        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
          <Label htmlFor="report-details">Conte o que aconteceu</Label>
          <Textarea
            id="report-details"
            maxLength={300}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </DialogNoCloseButton>
  )
}
