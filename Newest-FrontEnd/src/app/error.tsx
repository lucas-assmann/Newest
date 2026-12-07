"use client" // Telas de erro precisam ser Client Components

import { AlertTriangle } from "lucide-react"
import Link from "next/link"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"

/**
 * Aparece quando uma tela quebra (em vez da página de erro padrão do Next).
 * O erro vai para o console do navegador, para dar para investigar.
 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[Newest] erro na tela:", error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10">
          <AlertTriangle className="h-6 w-6 text-destructive" />
        </div>
        <h1 className="text-xl font-bold">Algo deu errado</h1>
        <p className="text-sm text-muted-foreground">
          Não foi possível mostrar esta tela. Tente de novo; se continuar, volte para o início.
        </p>
        <div className="flex gap-3 justify-center">
          <Button onClick={() => retry()} className="cursor-pointer">
            Tentar de novo
          </Button>
          <Button variant="outline" asChild>
            <Link href="/home">Voltar para o início</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
