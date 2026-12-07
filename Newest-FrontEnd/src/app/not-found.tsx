import { SearchX } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Página não encontrada",
}

/** Endereço que não existe (em vez da página 404 padrão do Next). */
export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <SearchX className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-xl font-bold">Página não encontrada</h1>
        <p className="text-sm text-muted-foreground">
          O endereço pode estar errado, ou a página foi removida.
        </p>
        <Button asChild>
          <Link href="/home">Voltar para o início</Link>
        </Button>
      </div>
    </div>
  )
}
