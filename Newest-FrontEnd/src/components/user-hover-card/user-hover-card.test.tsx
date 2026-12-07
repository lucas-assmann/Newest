import { fireEvent, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { fakeApi, renderWithQuery } from "@/test-utils/render"
import UserHoverCard, { profileHref } from "."

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))

const marina = {
  id: "u-marina",
  name: "marina_costa",
  avatar: null,
  bio: "Dev front-end.",
  createdAt: "2026-11-07T15:00:00.000Z",
  totalPosts: 2,
}

describe("UserHoverCard", () => {
  it("o próprio perfil abre em /profile; o dos outros, em /user/:id", () => {
    expect(profileHref("u1", "u1")).toBe("/profile")
    expect(profileHref("u1", "u2")).toBe("/user/u1")
    expect(profileHref("u1", undefined)).toBe("/user/u1")
  })

  it("o nome vira link para o perfil, com cursor de clique", async () => {
    fakeApi((config) =>
      config.url === "/user/me" ? { data: { id: "eu", name: "eu" } } : { data: marina },
    )
    renderWithQuery(<UserHoverCard userId="u-marina">marina_costa</UserHoverCard>)

    const link = screen.getByRole("link", { name: "marina_costa" })
    expect(link).toHaveAttribute("href", "/user/u-marina")
    expect(link).toHaveClass("cursor-pointer")
  })

  it("o clique no nome não dispara o clique do post em volta", () => {
    fakeApi(() => ({ data: { id: "eu", name: "eu" } }))
    const onCardClick = vi.fn()
    renderWithQuery(
      <div onClick={onCardClick}>
        <UserHoverCard userId="u-marina">marina_costa</UserHoverCard>
      </div>,
    )
    const link = screen.getByRole("link", { name: "marina_costa" })
    link.addEventListener("click", (e) => e.preventDefault()) // jsdom não navega
    fireEvent.click(link)
    expect(onCardClick).not.toHaveBeenCalled()
  })

  it("com o mouse parado em cima, mostra o cartão com bio e posts", async () => {
    fakeApi((config) =>
      config.url === "/user/me" ? { data: { id: "eu", name: "eu" } } : { data: marina },
    )
    renderWithQuery(<UserHoverCard userId="u-marina">marina_costa</UserHoverCard>)

    fireEvent.pointerEnter(screen.getByRole("link", { name: "marina_costa" }), { pointerType: "mouse" })

    expect(await screen.findByText("Dev front-end.", {}, { timeout: 2000 })).toBeInTheDocument()
    expect(screen.getByText("2 posts")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ver perfil" })).toHaveAttribute("href", "/user/u-marina")
  })
})
