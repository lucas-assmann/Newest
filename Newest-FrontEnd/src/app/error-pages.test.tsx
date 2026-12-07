import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import ErrorPage from "./error"
import NotFound from "./not-found"

describe("páginas de erro", () => {
  it("erro na tela: mostra aviso, registra no console e deixa tentar de novo", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    const retry = vi.fn()
    const error = new Error("quebrou")

    render(<ErrorPage error={error} retry={retry} />)

    expect(screen.getByText("Algo deu errado")).toBeInTheDocument()
    expect(log).toHaveBeenCalledWith("[Newest] erro na tela:", error)
    fireEvent.click(screen.getByText("Tentar de novo"))
    expect(retry).toHaveBeenCalled()
    expect(screen.getByText("Voltar para o início").closest("a")).toHaveAttribute("href", "/home")
    log.mockRestore()
  })

  it("página não encontrada: leva de volta para o início", () => {
    render(<NotFound />)
    expect(screen.getByText("Página não encontrada")).toBeInTheDocument()
    expect(screen.getByText("Voltar para o início").closest("a")).toHaveAttribute("href", "/home")
  })
})
