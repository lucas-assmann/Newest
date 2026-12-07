import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useIsMobile } from "./use-mobile"

function mockMatchMedia(initial: boolean) {
  let matches = initial
  const listeners = new Set<() => void>()
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      get matches() {
        return matches
      },
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    })),
  )
  return {
    resize(next: boolean) {
      matches = next
      listeners.forEach((fn) => fn())
    },
    listeners,
  }
}

describe("useIsMobile", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("lê o tamanho da tela já na primeira renderização", () => {
    mockMatchMedia(true)
    const { result } = renderHook(() => useIsMobile())
    expect(result.current).toBe(true)
  })

  it("atualiza quando a tela muda de tamanho", () => {
    const media = mockMatchMedia(false)
    const { result } = renderHook(() => useIsMobile())
    expect(result.current).toBe(false)

    act(() => media.resize(true))
    expect(result.current).toBe(true)
  })

  it("para de escutar ao desmontar", () => {
    const media = mockMatchMedia(false)
    const { unmount } = renderHook(() => useIsMobile())
    expect(media.listeners.size).toBe(1)
    unmount()
    expect(media.listeners.size).toBe(0)
  })
})
