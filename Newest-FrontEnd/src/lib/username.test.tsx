import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { fakeApi, renderWithQuery } from "@/test-utils/render"
import { RegisterSchema } from "@/schemas/register.schemas"
import { renderContentWithMentions } from "./render-mentions"
import { MENTION_TYPING } from "./username"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))

describe("nome de usuário e menção (front)", () => {
  it("destaca menções com acento inteiras, como link para o perfil", () => {
    fakeApi(() => ({ data: { id: "eu", name: "eu" } }))
    renderWithQuery(<p>{renderContentWithMentions("oi @TIAGÃO, tudo bem?")}</p>)
    const mention = screen.getByText("@TIAGÃO")
    expect(mention).toHaveClass("font-bold", "cursor-pointer")
    expect(mention).toHaveAttribute("role", "link")
  })

  it("o autocompletar reconhece a menção com acento sendo digitada", () => {
    expect("fala @jo".match(MENTION_TYPING)?.[1]).toBe("jo")
    expect("fala @joã".match(MENTION_TYPING)?.[1]).toBe("joã")
    expect("fala @ana ".match(MENTION_TYPING)).toBeNull()
  })

  it("cadastro: nome sem espaço nem símbolo", () => {
    const ok = (name: string) =>
      RegisterSchema.safeParse({ name, email: "a@a.com", password: "123456" }).success
    expect(ok("joão_2")).toBe(true)
    expect(ok("ana maria")).toBe(false)
    expect(ok("ana.maria")).toBe(false)
  })
})
