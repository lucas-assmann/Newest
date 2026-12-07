import { fireEvent, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ModerationClient from "@/app/(app)/moderacao/pageClient"
import { SidebarProvider } from "@/components/ui/sidebar"
import { queryKeys } from "@/lib/query-keys"
import { createTestQueryClient, fakeApi, renderWithQuery } from "@/test-utils/render"
import { ReportDialog } from "."

const POST_ID = "7f1d2c3a-0000-4000-8000-000000000001"

describe("<ReportDialog>", () => {
  it("exige um motivo antes de enviar", async () => {
    const sent = fakeApi()
    renderWithQuery(<ReportDialog open onClose={() => {}} target={{ postId: POST_ID }} what="post" />)

    fireEvent.click(screen.getByText("Enviar denúncia"))

    expect(await screen.findByRole("alert")).toHaveTextContent("Escolha um motivo")
    expect(sent).toHaveLength(0)
  })

  it("motivo \"outro\" pede o texto", async () => {
    fakeApi()
    renderWithQuery(<ReportDialog open onClose={() => {}} target={{ postId: POST_ID }} what="post" />)

    fireEvent.click(screen.getByLabelText("Outro motivo"))
    fireEvent.click(screen.getByText("Enviar denúncia"))

    expect(await screen.findByRole("alert")).toHaveTextContent("Conte o motivo da denúncia")
  })

  it("envia o alvo e o motivo para POST /reports e fecha", async () => {
    const sent = fakeApi(() => ({ data: { message: "Denúncia enviada. Obrigado por avisar." } }))
    const onClose = vi.fn()
    renderWithQuery(<ReportDialog open onClose={onClose} target={{ postId: POST_ID }} what="post" />)

    fireEvent.click(screen.getByLabelText("Spam ou propaganda"))
    fireEvent.click(screen.getByText("Enviar denúncia"))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent[0]).toMatchObject({ method: "post", url: "/reports" })
    expect(JSON.parse(sent[0].data)).toEqual({ postId: POST_ID, reason: "SPAM" })
  })

  it("mostra o erro da API (ex.: já denunciou)", async () => {
    fakeApi(() => ({ status: 409, data: { message: "Você já denunciou isto" } }))
    renderWithQuery(<ReportDialog open onClose={() => {}} target={{ postId: POST_ID }} what="post" />)

    fireEvent.click(screen.getByLabelText("Assédio ou ofensa"))
    fireEvent.click(screen.getByText("Enviar denúncia"))

    expect(await screen.findByRole("alert")).toHaveTextContent("Você já denunciou isto")
  })
})

describe("tela de moderação", () => {
  beforeEach(() => {
    // O SidebarProvider pergunta o tamanho da tela.
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  const renderPage = (isAdmin: boolean) => {
    const client = createTestQueryClient()
    client.setQueryData(queryKeys.me, { id: "eu", name: "eu", isAdmin })
    return renderWithQuery(
      <SidebarProvider>
        <ModerationClient />
      </SidebarProvider>,
      client,
    )
  }

  it("quem não modera vê só um aviso (e a fila nem é pedida)", () => {
    const sent = fakeApi()
    renderPage(false)
    expect(screen.getByText("Esta página é só para a moderação.")).toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })

  it("admin vê a denúncia e pode descartar", async () => {
    const sent = fakeApi((config) =>
      config.url === "/admin/reports" && config.method === "get"
        ? {
            data: {
              items: [
                {
                  id: "r1",
                  reason: "SPAM",
                  details: null,
                  createdAt: "2026-12-07T00:00:00Z",
                  postId: "p1",
                  commentId: null,
                  reporter: { id: "b", name: "bia" },
                  post: {
                    id: "p1",
                    title: "Promo",
                    content: "compre já",
                    images: [],
                    author: { id: "a", name: "ana", avatar: null },
                  },
                  comment: null,
                },
              ],
              nextCursor: null,
            },
          }
        : config.url === "/user/me"
          ? { data: { id: "eu", name: "eu", isAdmin: true } }
          : { data: {} },
    )
    renderPage(true)

    expect(await screen.findByText("Spam ou propaganda")).toBeInTheDocument()
    expect(screen.getByText(/denunciado por bia/)).toBeInTheDocument()

    fireEvent.click(screen.getByText("Descartar"))
    await waitFor(() =>
      expect(sent.some((c) => c.method === "patch" && c.url === "/admin/reports/r1/dismiss")).toBe(true),
    )
  })
})
