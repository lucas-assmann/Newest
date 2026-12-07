import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { RegisterSchema } from "@/schemas/register.schemas"
import { renderContentWithMentions } from "./render-mentions"
import { MENTION_TYPING } from "./username"

describe("nome de usuário e menção (front)", () => {
  it("destaca menções com acento inteiras", () => {
    render(<p>{renderContentWithMentions("oi @TIAGÃO, tudo bem?")}</p>)
    expect(screen.getByText("@TIAGÃO")).toHaveClass("font-bold")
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
