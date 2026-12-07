import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import Landing from "."

describe("página inicial", () => {
  it("leva a criar conta e a entrar", () => {
    render(<Landing />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Escreva. Alguém vai responder.")
    expect(screen.getByRole("link", { name: "Criar conta" })).toHaveAttribute("href", "/register")
    expect(screen.getAllByRole("link", { name: "Entrar" })[0]).toHaveAttribute("href", "/login")
  })

  it("não promete números que o projeto não tem", () => {
    render(<Landing />)
    expect(screen.queryByText(/mil membros/i)).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "O código está no GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/lucas-assmann/Newest",
    )
  })
})
