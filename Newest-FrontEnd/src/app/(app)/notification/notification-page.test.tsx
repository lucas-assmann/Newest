import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { fakeApi, renderWithQuery } from "@/test-utils/render"
import NotificationClient from "./pageClient"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/notification" }))

const notification = {
  id: "n1",
  type: "MENTION",
  read: false,
  createdAt: new Date().toISOString(),
  actor: { id: "u-thiago", name: "thiago_mendes", avatar: null },
  post: { id: "p1", title: "Bem-vindos ao Newest" },
}

describe("página de notificações", () => {
  it("enquanto carrega, mostra o esqueleto (e não 'nada por aqui')", () => {
    fakeApi(() => ({ data: new Promise(() => {}) }))
    renderWithQuery(<NotificationClient />)
    expect(screen.getByLabelText("Carregando notificações")).toBeInTheDocument()
    expect(screen.queryByText("Nada por aqui ainda")).not.toBeInTheDocument()
  })

  it("agrupa por período, destaca a nova, leva ao post e marca como lida", async () => {
    const sent = fakeApi((config) => {
      if (config.url === "/notification") return { data: { items: [notification], nextCursor: null } }
      if (config.url === "/notification/unread-count") return { data: 1 }
      return { data: { id: "eu", name: "eu" } }
    })
    renderWithQuery(<NotificationClient />)

    expect(await screen.findByRole("heading", { name: "Hoje" })).toBeInTheDocument()
    expect(screen.getByText("1 nova")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Bem-vindos ao Newest" })).toHaveAttribute("href", "/post/p1")
    expect(screen.getByRole("link", { name: "thiago_mendes" })).toHaveAttribute("href", "/user/u-thiago")
    await vi.waitFor(() =>
      expect(sent.some((c) => c.method === "patch" && c.url === "/notification/mark-all-read")).toBe(true),
    )
  })

  it("sem notificações, explica o que vai aparecer ali", async () => {
    fakeApi((config) =>
      config.url === "/notification" ? { data: { items: [], nextCursor: null } } : { data: 0 },
    )
    renderWithQuery(<NotificationClient />)
    expect(await screen.findByText("Nada por aqui ainda")).toBeInTheDocument()
  })
})
