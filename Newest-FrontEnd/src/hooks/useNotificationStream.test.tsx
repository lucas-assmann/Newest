import { waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { queryKeys } from "@/lib/query-keys"
import { parseSse } from "@/lib/sse"
import { createTestQueryClient, renderHookWithQuery } from "@/test-utils/render"
import { reconnectDelay, useNotificationStream } from "./useNotificationStream"

describe("parseSse", () => {
  it("separa eventos completos e guarda o pedaço que ainda não terminou", () => {
    const { events, rest } = parseSse("event: changed\ndata: {}\n\nevent: ping\ndata: {}\n\nevent: chan")
    expect(events).toEqual([
      { event: "changed", data: "{}" },
      { event: "ping", data: "{}" },
    ])
    expect(rest).toBe("event: chan")
  })

  it("entende quebras de linha do Windows (\\r\\n)", () => {
    expect(parseSse("event: changed\r\ndata: {}\r\n\r\n").events).toEqual([{ event: "changed", data: "{}" }])
  })
})

describe("reconnectDelay", () => {
  it("espera cada vez mais, até 30 s", () => {
    expect([0, 1, 2, 10].map(reconnectDelay)).toEqual([1000, 2000, 4000, 30000])
  })
})

/** Resposta de fetch com um corpo que manda estes pedaços e fica aberto. */
function streamResponse(chunks: string[], status = 200) {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((c) => controller.enqueue(encoder.encode(c)))
      // não fecha: como o canal de verdade, fica aberto
    },
  })
  return new Response(body, { status, headers: { "Content-Type": "text/event-stream" } })
}

describe("useNotificationStream", () => {
  beforeEach(() => localStorage.setItem("token", "meu-token"))
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it("abre o canal com o token no cabeçalho (não na URL) e atualiza ao receber \"changed\"", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      // o aviso chega em dois pedaços, como pode acontecer na rede
      streamResponse(["event: ping\ndata: {}\n\nevent: cha", "nged\ndata: {}\n\n"]),
    )
    vi.stubGlobal("fetch", fetchMock)
    const client = createTestQueryClient()
    const invalidate = vi.spyOn(client, "invalidateQueries")

    const { unmount } = renderHookWithQuery(() => useNotificationStream(), client)

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.notifications.all }),
    )
    expect(invalidate).toHaveBeenCalledTimes(1) // o ping não dispara nada
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/notification\/stream$/)
    expect(init.headers.Authorization).toBe("Bearer meu-token")
    unmount()
  })

  it("sem token, nem tenta conectar", () => {
    localStorage.clear()
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    renderHookWithQuery(() => useNotificationStream())
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("token recusado (401): não fica tentando de novo", async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    vi.stubGlobal("fetch", fetchMock)
    renderHookWithQuery(() => useNotificationStream())

    await vi.advanceTimersByTimeAsync(60_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it("se a conexão cair, reconecta sozinho", async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("rede caiu"))
      .mockResolvedValue(streamResponse([]))
    vi.stubGlobal("fetch", fetchMock)
    renderHookWithQuery(() => useNotificationStream())

    await vi.advanceTimersByTimeAsync(1000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })
})
